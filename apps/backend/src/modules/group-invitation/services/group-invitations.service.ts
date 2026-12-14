import { OutgoingEmail } from '@/core/email/outbox/email-delivery';
import {
  EmailOutbox,
  InjectEmailOutbox,
} from '@/core/email/outbox/email-outbox.interface';
import { renderEmail } from '@/core/email/render';
import {
  GROUP_INVITATION_SUBJECT,
  GroupInvitation as GroupInvitationEmail,
} from '@/core/email/templates/group-invitation';
import {
  dailyLimitWindowStart,
  GROUP_INVITATION_VALID_DAYS,
  GroupInvitation,
  hashInvitationToken,
  invitationExpiryOf,
  InvitationState,
  invitationStateOf,
  InvitationViolation,
  invitationViolations,
  isUnderDailyLimit,
  newInvitationToken,
  normalizeInvitationEmail,
  shownInvitationViolations,
} from '@/modules/group-invitation/domain/group-invitation';
import { GroupInvitationRepository } from '@/modules/group-invitation/repositories/group-invitation.repository';
import { Group } from '@/modules/group/domain/group';
import { GroupsService } from '@/modules/group/services/groups.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { emailNotVerifiedException } from '@/shared/auth/errors/email-not-verified.exception';
import { Config } from '@/shared/config/config.service';
import { apiError } from '@/shared/http/api-error';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

type AcceptanceViolation = Exclude<InvitationState, 'VALID'> | 'IS_MEMBER';

const VIOLATION_MESSAGES: Record<
  InvitationViolation | AcceptanceViolation,
  string
> = {
  GROUP_CANCELLED: 'The group was cancelled',
  IS_MEMBER: 'The person is already a member of this group',
  BLOCKED: 'This person cannot be invited',
  DAILY_LIMIT: 'The group has sent its invitations for today',
  NONE: 'There is no invitation to this group',
  INVALID: 'The invitation is no longer valid',
  NOT_FOR_YOU: 'The invitation is for someone else',
  EMAIL_NOT_VERIFIED: 'Verify your e-mail first',
};

// Messages plus the codes, so the client can say why in its language.
const violationsError = (
  violations: (InvitationViolation | AcceptanceViolation)[],
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: VIOLATION_MESSAGES,
  });

// Who to invite: a person picked in the search, or an address typed in.
export type Invitee = { userId: string } | { email: string };

export type MyInvitation = {
  state: InvitationState;
  // Only for VALID and EMAIL_NOT_VERIFIED: until when it may be accepted.
  expiresAt: Date | null;
};

/**
 * #296, ADR-0048: personal invitations to a group. An admin sends one by
 * e-mail; the invited person accepts or declines it on the group's page, from
 * the link (`token`) or from the bell (their own address).
 */
@Injectable()
export class GroupInvitationsService {
  private readonly logger = new Logger(GroupInvitationsService.name);

  constructor(
    private readonly repository: GroupInvitationRepository,
    private readonly groupsService: GroupsService,
    private readonly notificationsService: NotificationsService,
    private readonly blocks: UserBlockVisibility,
    @InjectEmailOutbox() private readonly outbox: EmailOutbox,
    private readonly config: Config,
  ) {}

  async invite(
    user: Identity,
    groupId: string,
    invitee: Invitee,
    now: Date = new Date(),
  ): Promise<void> {
    // Anyone who does not manage the group gets "not found" (ADR-0007).
    const group = await this.groupsService.getManagedGroup(groupId, user);

    let email: string;
    let inviteeId: string | null;
    if ('userId' in invitee) {
      const found = await this.repository.findUserEmail(invitee.userId);
      if (!found) throw new NotFoundException('User not found');
      email = normalizeInvitationEmail(found);
      inviteeId = invitee.userId;
    } else {
      email = normalizeInvitationEmail(invitee.email);
      inviteeId = await this.repository.findUserIdByEmail(email);
    }

    const [inviteeRole, muted, sentInLast24h] = await Promise.all([
      inviteeId ? this.groupsService.getMemberRole(groupId, inviteeId) : null,
      inviteeId ? this.blocks.mutedFor(user.id) : ([] as string[]),
      this.repository.countSentSince(groupId, dailyLimitWindowStart(now)),
    ]);
    const violations = invitationViolations({
      groupStatus: group.status,
      inviteeRole,
      // Either way: the admin blocked them, or they the admin.
      isBlocked: inviteeId !== null && muted.includes(inviteeId),
      sentInLast24h,
    });
    const shown = shownInvitationViolations(violations, !('userId' in invitee));
    if (shown.length > 0) throw violationsError(shown);
    // ADR-0048: a typed address of a member or of a blocked person gets the
    // same 204 as any other, and nothing is sent.
    if (violations.length > 0) return;

    const token = newInvitationToken();
    const expiresAt = invitationExpiryOf(now);
    const message = await this.invitationEmail({
      groupId,
      email,
      inviteeId,
      token,
      expiresAt,
    });
    // ADR-0048: the limit counted again under a lock, and the e-mail queued,
    // in the transaction that replaces the waiting invitation: concurrent
    // invitations cannot pass the limit, and a failure keeps the old link.
    const outcome = await this.repository.replacePending(
      {
        groupId,
        email,
        tokenHash: hashInvitationToken(token),
        invitedById: user.id,
        at: now,
        expiresAt,
      },
      {
        dailyLimit: {
          since: dailyLimitWindowStart(now),
          isUnder: isUnderDailyLimit,
        },
        alongside: (tx) => this.outbox.enqueue([message], tx),
      },
    );
    if (outcome.kind === 'DAILY_LIMIT') throw violationsError(['DAILY_LIMIT']);
    if (outcome.kind === 'CONFLICT') {
      throw apiError(HttpStatus.CONFLICT, ['INVITATION_SENT_MEANWHILE'], {
        message: 'Another invitation was sent just now',
      });
    }
    if (inviteeId) await this.notifyInvitee(group, inviteeId, user);
  }

  // The bell is on top of the e-mail, which is on its way already: a failure
  // here must not tell the admin the invitation failed, or a retry would
  // replace it and spend another of the day's invitations.
  private async notifyInvitee(
    group: Group,
    inviteeId: string,
    invitedBy: Identity,
  ): Promise<void> {
    try {
      await this.notificationsService.notifyGroupInvitation({
        group,
        inviteeId,
        invitedBy,
      });
    } catch (error) {
      this.logger.error(
        `Group invitation notification failed for group ${group.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /** What the signed-in person's invitation to the group means for them. */
  async getMyInvitation(
    user: Identity,
    groupId: string,
    token?: string,
    now: Date = new Date(),
  ): Promise<MyInvitation> {
    // A group the person may not see has no invitation for them either.
    await this.groupsService.assertPublicGroup(groupId, user);
    const { invitation, state } = await this.resolve(user, groupId, token, now);
    return {
      state,
      expiresAt:
        invitation && (state === 'VALID' || state === 'EMAIL_NOT_VERIFIED')
          ? invitation.expiresAt
          : null,
    };
  }

  async accept(
    user: Identity,
    groupId: string,
    token?: string,
    now: Date = new Date(),
  ): Promise<void> {
    await this.groupsService.assertPublicGroup(groupId, user);
    const { invitation, state } = await this.resolve(user, groupId, token, now);
    if (state === 'EMAIL_NOT_VERIFIED') {
      throw emailNotVerifiedException('joining a group');
    }
    if (state !== 'VALID') throw violationsError([state]);
    if (!invitation) throw violationsError(['NONE']);
    const outcome = await this.repository.accept({
      invitationId: invitation.id,
      userId: user.id,
      at: now,
    });
    if (outcome !== 'ACCEPTED') throw violationsError([outcome]);
  }

  // Declining needs no verified e-mail: it lets nobody in.
  async decline(
    user: Identity,
    groupId: string,
    token?: string,
    now: Date = new Date(),
  ): Promise<void> {
    await this.groupsService.assertPublicGroup(groupId, user);
    const { invitation, state } = await this.resolve(user, groupId, token, now);
    if (state !== 'VALID' && state !== 'EMAIL_NOT_VERIFIED') {
      throw violationsError([state]);
    }
    if (!invitation) throw violationsError(['NONE']);
    const declined = await this.repository.decline({
      invitationId: invitation.id,
      userId: user.id,
      at: now,
    });
    if (!declined) throw violationsError(['INVALID']);
  }

  // The link's invitation, or else the one waiting for the person's own
  // address; who owns its address is read now, not when it was sent.
  private async resolve(
    user: Identity,
    groupId: string,
    token: string | undefined,
    now: Date,
  ): Promise<{
    invitation: GroupInvitation | null;
    state: InvitationState;
  }> {
    const invitation = token
      ? await this.repository.findByTokenHash(
          groupId,
          hashInvitationToken(token),
        )
      : await this.repository.findPendingForEmail(
          groupId,
          normalizeInvitationEmail(user.email),
          now,
        );
    // A link nobody knows is as dead as a used one.
    if (token && !invitation) return { invitation: null, state: 'INVALID' };
    const [viewerRole, muted, adminIds] = await Promise.all([
      this.groupsService.getMemberRole(groupId, user.id),
      invitation ? this.blocks.mutedFor(user.id) : ([] as string[]),
      invitation ? this.groupsService.getAdminIds(groupId) : ([] as string[]),
    ]);
    return {
      invitation,
      state: invitationStateOf({
        invitation,
        viewer: user,
        viewerRole,
        isBlockedWithAdmin: adminIds.some((id) => muted.includes(id)),
        now,
      }),
    };
  }

  // Critical: the link is the whole point and the group's daily limit keeps
  // the volume down, so the per-recipient cap must not hold it back
  // (ADR-0018). It names neither the group nor who invited.
  private async invitationEmail(input: {
    groupId: string;
    email: string;
    inviteeId: string | null;
    token: string;
    expiresAt: Date;
  }): Promise<OutgoingEmail> {
    const url = `${this.config.frontendUrl}/groups/${input.groupId}?invite=${encodeURIComponent(input.token)}`;
    const html = await renderEmail(GroupInvitationEmail, {
      url,
      validDays: GROUP_INVITATION_VALID_DAYS,
    });
    const email = {
      critical: true,
      to: input.email,
      subject: GROUP_INVITATION_SUBJECT,
      html,
      validUntil: input.expiresAt,
    };
    return input.inviteeId
      ? { ...email, kind: 'GROUP_INVITATION', recipientId: input.inviteeId }
      : { ...email, kind: 'GROUP_INVITATION' };
  }
}
