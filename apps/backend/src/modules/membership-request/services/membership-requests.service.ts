import { Group } from '@/modules/group/domain/group';
import { GroupsService } from '@/modules/group/services/groups.service';
import {
  ApplicantProfile,
  currentMembershipRequestOf,
  MembershipDecisionViolation,
  membershipDecisionViolations,
  MembershipRequest,
  MembershipRuleViolation,
  membershipRuleViolations,
  MY_MEMBERSHIP_REQUESTS_PAGE_SIZE,
  MyMembershipRequestPage,
  MyMembershipRequestSection,
  PendingMembershipRequest,
} from '@/modules/membership-request/domain/membership-request';
import { MembershipRequestRepository } from '@/modules/membership-request/repositories/membership-request.repository';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { emailNotVerifiedException } from '@/shared/auth/errors/email-not-verified.exception';
import { apiError } from '@/shared/http/api-error';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

const VIOLATION_MESSAGES: Record<
  MembershipRuleViolation | MembershipDecisionViolation,
  string
> = {
  IS_MEMBER: 'You are already a member of this group',
  ALREADY_REQUESTED: 'You have already asked to join this group',
  REJECTED_BEFORE: 'Your request to join this group was rejected',
  BLOCKED_ADMIN: 'You blocked the owner or an admin of this group',
  GROUP_CANCELLED: 'The group was cancelled',
  NOT_PENDING: 'The request no longer waits for a decision',
  APPLICANT_IS_MEMBER: 'The applicant is already a member of this group',
};

// Messages plus the codes, so the client can say why in its language.
const violationsError = (
  violations: (MembershipRuleViolation | MembershipDecisionViolation)[],
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: VIOLATION_MESSAGES,
  });

// What the signed-in person sees in the membership panel of a group.
export type MyMembershipRequestState = {
  request: MembershipRequest | null;
  // Empty when they may ask to join now.
  violations: MembershipRuleViolation[];
  // What the admins see of them, so the request form can show it.
  applicant: ApplicantProfile;
};

@Injectable()
export class MembershipRequestsService {
  constructor(
    private readonly repository: MembershipRequestRepository,
    private readonly groupsService: GroupsService,
    private readonly notificationsService: NotificationsService,
    private readonly blocks: UserBlockVisibility,
  ) {}

  async getMyRequestState(
    user: Identity,
    groupId: string,
  ): Promise<MyMembershipRequestState> {
    await this.groupsService.assertPublicGroup(groupId, user);
    const [role, requests, applicant, blocks] = await Promise.all([
      this.groupsService.getMemberRole(groupId, user.id),
      this.repository.getRequestsOf(groupId, user.id),
      this.repository.getApplicantProfile(user.id),
      this.blocksOf(groupId, user),
    ]);
    return {
      request: currentMembershipRequestOf(requests),
      violations: membershipRuleViolations(role, requests, blocks),
      applicant,
    };
  }

  // F-07.7: one section of the person's own requests, in every group.
  async listMyRequests(
    user: Identity,
    section: MyMembershipRequestSection,
    cursor?: string,
  ): Promise<MyMembershipRequestPage> {
    return this.repository.listRequestsOfUser(
      user.id,
      section,
      MY_MEMBERSHIP_REQUESTS_PAGE_SIZE,
      cursor,
    );
  }

  // ADR-0028: joining a group that lets anyone in. The person is a member at
  // once, but the rules are the request's: a member cannot join again and a
  // rejection is final for the group (ADR-0014). A request that still waits is
  // withdrawn, so nothing is left in the admins' queue.
  async joinOpenGroup(user: Identity, groupId: string): Promise<void> {
    if (!user.emailVerified) {
      throw emailNotVerifiedException('joining a group');
    }
    const group = await this.groupsService.assertPublicGroup(groupId, user);
    if (group.approvalMode !== 'OPEN') {
      throw apiError(HttpStatus.BAD_REQUEST, ['GROUP_NEEDS_APPROVAL'], {
        message: 'This group decides on requests to join: ask to join instead',
      });
    }
    const [role, requests, blocks] = await Promise.all([
      this.groupsService.getMemberRole(groupId, user.id),
      this.repository.getRequestsOf(groupId, user.id),
      // #65: nor into a group run by someone the person blocked.
      this.blocksOf(groupId, user),
    ]);
    // A waiting request is no obstacle here: it is closed below.
    const violations = membershipRuleViolations(role, requests, blocks).filter(
      (violation) => violation !== 'ALREADY_REQUESTED',
    );
    if (violations.length > 0) throw violationsError(violations);
    if (!(await this.groupsService.addMember(groupId, user.id))) {
      throw violationsError(['IS_MEMBER']);
    }
    await this.repository.withdrawPending(groupId, user.id, new Date());
  }

  // F-07.3: a request waits for the group's admins; automatic approval is
  // F-05.5. Only a public, active group can be asked to join (else 404).
  async requestMembership(
    user: Identity,
    groupId: string,
    message?: string,
  ): Promise<MembershipRequest> {
    // #239: no request to the group of an owner blocked from the applicant.
    const group = await this.groupsService.getPublicGroup(groupId, user);
    // ADR-0028: a group that lets anyone in has nothing to decide; the person
    // joins directly (POST /groups/:groupId/requests/join).
    if (group.approvalMode === 'OPEN') {
      throw apiError(HttpStatus.BAD_REQUEST, ['GROUP_OPEN'], {
        message:
          'This group lets anyone in: join it directly, no request is needed',
      });
    }
    const [role, requests, blocks] = await Promise.all([
      this.groupsService.getMemberRole(groupId, user.id),
      this.repository.getRequestsOf(groupId, user.id),
      this.blocksOf(groupId, user),
    ]);
    const violations = membershipRuleViolations(role, requests, blocks);
    if (violations.length > 0) throw violationsError(violations);

    // The applicant comes from the session, never from the request body.
    const request = await this.repository.createPending({
      groupId,
      userId: user.id,
      message,
    });
    if (!request) throw violationsError(['ALREADY_REQUESTED']);
    // The founder and the admins have a decision to make (ADR-0015).
    await this.notificationsService.notifyNewMembershipRequest({
      group,
      adminIds: await this.groupsService.getAdminIds(groupId),
      applicant: user,
    });
    return request;
  }

  // Needs no look at the group: a pending request can be taken back even once
  // the group is cancelled.
  async withdrawMyRequest(
    user: Identity,
    groupId: string,
    now: Date = new Date(),
  ): Promise<void> {
    const withdrawn = await this.repository.withdrawPending(
      groupId,
      user.id,
      now,
    );
    if (!withdrawn)
      throw new NotFoundException('No pending request to withdraw');
  }

  // F-07.3: the requests waiting on the group, for its admins.
  async getPendingRequests(
    user: Identity,
    groupId: string,
  ): Promise<PendingMembershipRequest[]> {
    await this.groupsService.getManagedGroup(groupId, user);
    return this.repository.getPendingRequests(
      groupId,
      await this.blocks.hiddenFor(user.id),
    );
  }

  // F-07.3: the applicant becomes a member and counts towards the group. The
  // message goes to them (#153).
  async approveRequest(
    user: Identity,
    groupId: string,
    requestId: string,
    message?: string,
    now: Date = new Date(),
  ): Promise<MembershipRequest> {
    const { group, request } = await this.getDecidable(
      user,
      groupId,
      requestId,
    );
    const violations = membershipDecisionViolations(group, request);
    if (violations.length > 0) throw violationsError(violations);

    const approved = await this.repository.approvePending({
      groupId,
      requestId,
      message,
      at: now,
    });
    if (typeof approved === 'string') throw violationsError([approved]);
    await this.notificationsService.notifyMembershipRequestDecided({
      group,
      request: approved,
      decision: 'APPROVED',
      decidedBy: user,
    });
    return approved;
  }

  // F-07.3. Final for the group (ADR-0014); the applicant sees the message on
  // the group and in their overview (F-07.7).
  async rejectRequest(
    user: Identity,
    groupId: string,
    requestId: string,
    message?: string,
    now: Date = new Date(),
  ): Promise<MembershipRequest> {
    const { group, request } = await this.getDecidable(
      user,
      groupId,
      requestId,
    );
    const violations = membershipDecisionViolations(group, request);
    if (violations.length > 0) throw violationsError(violations);

    const rejected = await this.repository.rejectPending({
      groupId,
      requestId,
      message,
      at: now,
    });
    if (!rejected) throw violationsError(['NOT_PENDING']);
    await this.notificationsService.notifyMembershipRequestDecided({
      group,
      request: rejected,
      decision: 'REJECTED',
      decidedBy: user,
    });
    return rejected;
  }

  private async getDecidable(
    user: Identity,
    groupId: string,
    requestId: string,
  ): Promise<{ group: Group; request: MembershipRequest }> {
    // The group module decides who manages it, and answers 404 to the rest.
    const group = await this.groupsService.getManagedGroup(groupId, user);
    const request = await this.repository.getRequest(groupId, requestId);
    if (!request) throw new NotFoundException('Request not found');
    return { group, request };
  }

  // #238: the requests waiting on any group, for the administration
  // (visibility matrix: Superadmin sees the applicants and their messages).
  async getPendingRequestsForAdministration(
    groupId: string,
  ): Promise<PendingMembershipRequest[]> {
    await this.groupsService.getGroupForAdministration(groupId);
    return this.repository.getPendingRequests(groupId);
  }

  // #239, ADR-0022: called by the administration once two people are blocked
  // from each other. Nobody is told: the block must not show.
  closeBlockedPair(
    a: string,
    b: string,
    now: Date = new Date(),
  ): Promise<void> {
    return this.repository.closeBlockedPair(a, b, now);
  }

  // #65, ADR-0031: whether the person blocked someone who runs the group.
  private async blocksOf(
    groupId: string,
    user: Identity,
  ): Promise<{ adminIds: string[]; blockedIds: string[] }> {
    const [adminIds, blockedIds] = await Promise.all([
      this.groupsService.getAdminIds(groupId),
      this.blocks.blockedBy(user.id),
    ]);
    return { adminIds, blockedIds };
  }
}
