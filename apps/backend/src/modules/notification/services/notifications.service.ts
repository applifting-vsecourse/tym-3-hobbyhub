import {
  Decision,
  EventChange,
  EventReminderKind,
  NewNotification,
  Notification,
  NotificationFilter,
  NotificationKind,
  NotificationPage,
  NotificationPayload,
  Page,
  PremiumNotificationType,
  RatingPromptKind,
  recipientsExcept,
  ReminderOccupancy,
} from '@/modules/notification/domain/notification';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { NotificationEmailsService } from '@/modules/notification/services/notification-emails.service';
import { Identity } from '@/shared/auth/domain/identity';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';

// What the places where something happens know, and hand over (ADR-0015):
// the facts, never who should be told or what is stored. This service decides
// the recipients from them and the payload per type, and depends on no other
// module's service, so none of them depends on it in a circle.
type Who = Pick<Identity, 'id'>;
type AnEvent = { id: string };
type AGroup = { id: string };
type ARequest = { userId: string; decisionMessage: string | null };
type AFriendRequest = { id: string };

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly repository: NotificationRepository,
    private readonly emails: NotificationEmailsService,
    private readonly blocks: UserBlockVisibility,
  ) {}

  // -------------------------------------------------------------------------
  // The recipient's side: the bell and the page.
  // -------------------------------------------------------------------------

  // Without what people blocked from the user caused, nor what
  // the people the user blocked caused.
  async listMine(
    user: Identity,
    page: Page,
    filter: NotificationFilter = {},
  ): Promise<NotificationPage> {
    return this.repository.listOf(
      user.id,
      page,
      filter,
      await this.blocks.mutedFor(user.id),
    );
  }

  async countUnread(user: Identity): Promise<number> {
    return this.repository.countUnread(
      user.id,
      await this.blocks.mutedFor(user.id),
    );
  }

  // Someone else's notification does not exist for the user: 404, never 403.
  async markRead(
    user: Identity,
    id: string,
    now: Date = new Date(),
  ): Promise<Notification> {
    const notification = await this.repository.markRead(user.id, id, now);
    if (!notification) throw new NotFoundException('Notification not found');
    return notification;
  }

  // Without a kind every unread one; with it only the unread ones of that kind
  // (the page marks read what its filter shows).
  markAllRead(
    user: Identity,
    kind?: NotificationKind,
    now: Date = new Date(),
  ): Promise<number> {
    return this.repository.markAllRead(user.id, now, kind);
  }

  // -------------------------------------------------------------------------
  // The places where something happens call one of these, after the change
  // is saved. None of them throws: the change stays, the worst case is a
  // missing notification (ADR-0015).
  // -------------------------------------------------------------------------

  // Every organizer of the event, co-organizers included (ADR-0005).
  // Without the e-mail when the place asking says so; the bell still
  // tells them.
  notifyNewParticipationRequest(input: {
    event: AnEvent & { organizerIds: readonly string[] };
    applicant: Who;
    withEmail?: boolean;
  }): Promise<void> {
    return this.record(
      {
        type: 'NEW_REQUESTS',
        recipientIds: recipientsExcept(
          input.event.organizerIds,
          input.applicant.id,
        ),
        actorId: input.applicant.id,
        eventId: input.event.id,
      },
      input.withEmail ?? true,
    );
  }

  // Every organizer of the event, with the participant's words, which
  // a cancellation always has (ADR-0017). Their e-mail leaves
  // the words out, as the visibility matrix asks of every e-mail.
  notifyParticipantCancelled(input: {
    event: AnEvent & { organizerIds: readonly string[] };
    participant: Who;
    message: string;
  }): Promise<void> {
    return this.record({
      type: 'PARTICIPANT_CANCELLED',
      recipientIds: recipientsExcept(
        input.event.organizerIds,
        input.participant.id,
      ),
      actorId: input.participant.id,
      eventId: input.event.id,
      payload: { message: input.message },
    });
  }

  // The applicant, with the organizer's words when there are any.
  // `asSubstitute`: the event was full, so the approval made them a
  // substitute (ADR-0051).
  notifyParticipationRequestDecided(input: {
    event: AnEvent;
    request: ARequest;
    decision: Decision;
    decidedBy: Who;
    asSubstitute?: boolean;
  }): Promise<void> {
    return this.record({
      type: 'REQUEST_DECIDED',
      recipientIds: recipientsExcept(
        [input.request.userId],
        input.decidedBy.id,
      ),
      actorId: input.decidedBy.id,
      eventId: input.event.id,
      payload: {
        decision: input.decision,
        ...(input.asSubstitute ? { asSubstitute: true } : {}),
        ...(input.request.decisionMessage
          ? { message: input.request.decisionMessage }
          : {}),
      },
    });
  }

  // The approved participants, when the time or the place moved.
  // Nothing is sent for an edit that changed neither.
  notifyEventChanged(input: {
    event: AnEvent;
    changes: EventChange[];
    participantIds: readonly string[];
    changedBy: Who;
  }): Promise<void> {
    if (input.changes.length === 0) return Promise.resolve();
    return this.record({
      type: 'EVENT_CHANGED',
      recipientIds: recipientsExcept(input.participantIds, input.changedBy.id),
      actorId: input.changedBy.id,
      eventId: input.event.id,
      payload: { changes: input.changes },
    });
  }

  // The approved participants, the people still waiting for a decision and
  // the substitutes (ADR-0051); they all came for nothing otherwise.
  notifyEventCancelled(input: {
    event: AnEvent;
    participantIds: readonly string[];
    applicantIds: readonly string[];
    waitlistedIds: readonly string[];
    cancelledBy: Who;
  }): Promise<void> {
    return this.record({
      type: 'EVENT_CANCELLED',
      recipientIds: recipientsExcept(
        [
          ...input.participantIds,
          ...input.applicantIds,
          ...input.waitlistedIds,
        ],
        input.cancelledBy.id,
      ),
      actorId: input.cancelledBy.id,
      eventId: input.event.id,
    });
  }

  // ADR-0022: an administrator hid the event, or brought it back. The
  // organizers hear why it was hidden; the participants, the people waiting
  // for a decision and the waitlist only that it is gone or back. Nobody is
  // the actor: an administrator is not a user.
  async notifyEventHidden(input: {
    event: AnEvent;
    organizerIds: readonly string[];
    participantIds: readonly string[];
    applicantIds: readonly string[];
    waitlistedIds: readonly string[];
    reason: string;
  }): Promise<void> {
    await this.notifyModeration('EVENT_HIDDEN', input, {
      reason: input.reason,
    });
  }

  async notifyEventRestored(input: {
    event: AnEvent;
    organizerIds: readonly string[];
    participantIds: readonly string[];
    applicantIds: readonly string[];
    waitlistedIds: readonly string[];
  }): Promise<void> {
    await this.notifyModeration('EVENT_RESTORED', input, {});
  }

  private async notifyModeration(
    type: 'EVENT_HIDDEN' | 'EVENT_RESTORED',
    input: {
      event: AnEvent;
      organizerIds: readonly string[];
      participantIds: readonly string[];
      applicantIds: readonly string[];
      waitlistedIds: readonly string[];
    },
    organizerPayload: NotificationPayload,
  ): Promise<void> {
    const organizerIds = recipientsExcept(input.organizerIds, null);
    await this.record({
      type,
      recipientIds: organizerIds,
      actorId: null,
      eventId: input.event.id,
      payload: organizerPayload,
    });
    await this.record({
      type,
      recipientIds: recipientsExcept(
        [
          ...input.participantIds,
          ...input.applicantIds,
          ...input.waitlistedIds,
        ],
        null,
      ).filter((id) => !organizerIds.includes(id)),
      actorId: null,
      eventId: input.event.id,
    });
  }

  // A seat freed up on a full event; the people watching it who hear now. With
  // a head start over the others, `othersToldAt` says when those hear.
  // The caller knows who watches, who may still see the event and who has no
  // seat; whoever freed the seat is left out here too. Nobody is the actor:
  // the watchers must not learn who left, nor the others who watches.
  notifySpotAvailable(input: {
    event: AnEvent;
    watcherIds: readonly string[];
    freedBy: Who | null;
    othersToldAt?: Date;
  }): Promise<void> {
    return this.record({
      type: 'SPOT_AVAILABLE',
      recipientIds: recipientsExcept(
        input.watcherIds,
        input.freedBy?.id ?? null,
      ),
      actorId: null,
      eventId: input.event.id,
      ...(input.othersToldAt && {
        payload: { othersToldAt: input.othersToldAt.toISOString() },
      }),
    });
  }

  // ADR-0051: substitutes who moved up to free seats. Each hears that the
  // seat is theirs; the organizers hear who took it, one notification per
  // substitute. Nobody caused it, so the substitute is the actor only of
  // the organizers' copy.
  async notifySubstitutesPromoted(input: {
    event: AnEvent & { organizerIds: readonly string[] };
    substituteIds: readonly string[];
  }): Promise<void> {
    if (input.substituteIds.length === 0) return;
    await this.record({
      type: 'SUBSTITUTE_PROMOTED',
      recipientIds: [...input.substituteIds],
      actorId: null,
      eventId: input.event.id,
    });
    for (const substituteId of input.substituteIds) {
      await this.record({
        type: 'SUBSTITUTE_TOOK_SEAT',
        recipientIds: recipientsExcept(input.event.organizerIds, substituteId),
        actorId: substituteId,
        eventId: input.event.id,
      });
    }
  }

  // ADR-0034: an organizer with premium promotes a public event; the
  // caller picked the people. The organizer is the actor, so nobody blocked
  // from them hears of it, now or later. The activity and the city are for the
  // e-mail.
  notifyEventPromoted(input: {
    event: AnEvent & { startAt: Date };
    activity: string;
    city: string | null;
    recipientIds: readonly string[];
    promotedBy: Who;
  }): Promise<void> {
    return this.record({
      type: 'EVENT_PROMOTED',
      recipientIds: recipientsExcept(input.recipientIds, input.promotedBy.id),
      actorId: input.promotedBy.id,
      eventId: input.event.id,
      payload: {
        startsAt: input.event.startAt.toISOString(),
        promotion: { activity: input.activity, city: input.city },
      },
    });
  }

  // ADR-0040: an organizer (co-organizers included) wrote to the
  // approved participants; the caller picked them and left out the people a
  // block stands between. The words go in the payload for the bell; the
  // e-mail leaves them out, like every organizer's words.
  notifyEventMessage(input: {
    event: AnEvent;
    message: string;
    recipientIds: readonly string[];
    sentBy: Who;
  }): Promise<void> {
    return this.record({
      type: 'EVENT_MESSAGE',
      recipientIds: recipientsExcept(input.recipientIds, input.sentBy.id),
      actorId: input.sentBy.id,
      eventId: input.event.id,
      payload: { message: input.message },
    });
  }

  // ADR-0034: the event was called off, hidden or moved, so the
  // invitations still waiting in the e-mail queue do not go. When there is
  // nothing left to come to (called off, hidden) the bell loses them too; who
  // signed up hears of that on their own. Never throws, like the rest.
  async withdrawEventPromotion(
    event: AnEvent,
    { isEventGone = false }: { isEventGone?: boolean } = {},
  ): Promise<void> {
    try {
      const ids = await this.repository.findIdsOfEvent(
        event.id,
        'EVENT_PROMOTED',
      );
      if (ids.length === 0) return;
      // First the e-mails: they are found by the notifications.
      await this.emails.withdrawFor(ids);
      if (isEventGone) await this.repository.deleteByIds(ids);
    } catch (error) {
      this.logger.error(
        `Could not withdraw the promotion of event ${event.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // ADR-0023: a report the user filed was dealt with. It names neither
  // the target nor the outcome, so it gives away no block between two people
  // and nothing of what the administrator did. Nobody is the actor.
  notifyReportResolved(input: { reporterId: string }): Promise<void> {
    return this.record({
      type: 'REPORT_RESOLVED',
      recipientIds: [input.reporterId],
      actorId: null,
    });
  }

  // ADR-0021: the event starts in a day or in 2 hours. The organizers
  // (co-organizers included) get their own version, with how full the event
  // is; someone who organizes and has a seat gets only that one. Nobody
  // caused it, so there is no actor.
  async notifyEventReminder(input: {
    event: AnEvent;
    reminder: EventReminderKind;
    startAt: Date;
    organizerIds: readonly string[];
    participantIds: readonly string[];
    occupancy: ReminderOccupancy;
  }): Promise<void> {
    const organizerIds = recipientsExcept(input.organizerIds, null);
    const startsAt = input.startAt.toISOString();
    await this.record({
      type: 'HOSTED_EVENT_REMINDER',
      recipientIds: organizerIds,
      actorId: null,
      eventId: input.event.id,
      payload: {
        reminder: input.reminder,
        startsAt,
        occupancy: input.occupancy,
      },
    });
    await this.record({
      type: 'EVENT_REMINDER',
      recipientIds: recipientsExcept(input.participantIds, null).filter(
        (id) => !organizerIds.includes(id),
      ),
      actorId: null,
      eventId: input.event.id,
      payload: { reminder: input.reminder, startsAt },
    });
  }

  // ADR-0027: the rating period of an event is on. The main organizer
  // gets one call for the whole event, each participant one to rate the
  // organizer; the caller decides who still has someone to rate. Nobody
  // caused it, so nobody is left out for a block here: the caller already
  // left out the participants blocked from the organizer.
  async notifyRatingPrompt(input: {
    event: AnEvent;
    prompt: RatingPromptKind;
    deadline: Date;
    organizerId: string | null;
    participantIds: readonly string[];
  }): Promise<void> {
    const payload = {
      prompt: input.prompt,
      deadline: input.deadline.toISOString(),
    };
    if (input.organizerId) {
      await this.record({
        type: 'HOSTED_RATING_PROMPT',
        recipientIds: [input.organizerId],
        actorId: null,
        eventId: input.event.id,
        payload,
      });
    }
    await this.record({
      type: 'RATING_PROMPT',
      recipientIds: recipientsExcept(input.participantIds, input.organizerId),
      actorId: null,
      eventId: input.event.id,
      payload,
    });
  }

  // The group's founder and admins (ADR-0007).
  notifyNewMembershipRequest(input: {
    group: AGroup;
    adminIds: readonly string[];
    applicant: Who;
  }): Promise<void> {
    return this.record({
      type: 'NEW_REQUESTS',
      recipientIds: recipientsExcept(input.adminIds, input.applicant.id),
      actorId: input.applicant.id,
      groupId: input.group.id,
    });
  }

  // ADR-0048: the invited person, when the address has an account. The
  // bell only: the invitation sends its own e-mail with the link, so this
  // type makes none (`notificationEmailOf` has no draft for it).
  notifyGroupInvitation(input: {
    group: AGroup;
    inviteeId: string;
    invitedBy: Who;
  }): Promise<void> {
    return this.record({
      type: 'GROUP_INVITATION',
      recipientIds: recipientsExcept([input.inviteeId], input.invitedBy.id),
      actorId: input.invitedBy.id,
      groupId: input.group.id,
    });
  }

  notifyMembershipRequestDecided(input: {
    group: AGroup;
    request: ARequest;
    decision: Decision;
    decidedBy: Who;
  }): Promise<void> {
    return this.record({
      type: 'REQUEST_DECIDED',
      recipientIds: recipientsExcept(
        [input.request.userId],
        input.decidedBy.id,
      ),
      actorId: input.decidedBy.id,
      groupId: input.group.id,
      payload: {
        decision: input.decision,
        ...(input.request.decisionMessage
          ? { message: input.request.decisionMessage }
          : {}),
      },
    });
  }

  // The recipient of a friend request, unless the sender is over the
  // limit of notified requests (the friendship module decides, ADR-0026).
  notifyFriendRequest(input: {
    request: AFriendRequest;
    sender: Who;
    recipientId: string;
  }): Promise<void> {
    return this.record({
      type: 'FRIEND_REQUEST',
      recipientIds: recipientsExcept([input.recipientId], input.sender.id),
      actorId: input.sender.id,
      friendRequestId: input.request.id,
    });
  }

  // The sender, once the recipient accepts. A rejection tells nobody.
  notifyFriendRequestAccepted(input: {
    request: AFriendRequest;
    senderId: string;
    acceptedBy: Who;
  }): Promise<void> {
    return this.record({
      type: 'FRIEND_REQUEST_ACCEPTED',
      recipientIds: recipientsExcept([input.senderId], input.acceptedBy.id),
      actorId: input.acceptedBy.id,
      friendRequestId: input.request.id,
    });
  }

  // ADR-0044: both of a pair chose "Chci hrát spolu" and became friends.
  // Each hears of the other; only the bell, no e-mail.
  async notifyPartnerMatch(input: {
    pair: readonly [Who, Who];
  }): Promise<void> {
    const [one, other] = input.pair;
    await Promise.all([
      this.record({
        type: 'PARTNER_MATCH',
        recipientIds: recipientsExcept([one.id], other.id),
        actorId: other.id,
      }),
      this.record({
        type: 'PARTNER_MATCH',
        recipientIds: recipientsExcept([other.id], one.id),
        actorId: one.id,
      }),
    ]);
  }

  // A withdrawn request takes its notification away (ADR-0026). An
  // e-mail already queued stays: it names nobody and leads to the tab.
  async removeFriendRequestNotifications(
    request: AFriendRequest,
  ): Promise<void> {
    try {
      await this.repository.deleteOfFriendRequest(request.id);
    } catch (error) {
      this.logger.error(
        `Could not remove the notifications of friend request ${request.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // ADR-0042: something happened to the owner's own premium. Nobody
  // caused it and only the owner hears of it. The caller tells only once per
  // payment, card or period; `premiumUntil` is the end of the paid period,
  // none for a new card.
  async notifyPremium(input: {
    type: PremiumNotificationType;
    owner: Who;
    premiumUntil: Date | null;
  }): Promise<void> {
    await this.record({
      type: input.type,
      recipientIds: [input.owner.id],
      actorId: null,
      payload: input.premiumUntil
        ? { premiumUntil: input.premiumUntil.toISOString() }
        : {},
    });
  }

  // The recipient decided the request, wherever: its notification is
  // seen. Like the rest, it never fails the decision.
  async markFriendRequestNotificationRead(
    recipient: Who,
    request: AFriendRequest,
    now: Date = new Date(),
  ): Promise<void> {
    try {
      await this.repository.markReadOfFriendRequest(
        recipient.id,
        request.id,
        now,
      );
    } catch (error) {
      this.logger.error(
        `Could not mark the notification of friend request ${request.id} read`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async record(data: NewNotification, withEmail = true): Promise<void> {
    if (data.recipientIds.length === 0) return;
    let ids: string[];
    try {
      // Nobody hears from someone blocked from them, nor from
      // someone they blocked.
      const hidden = data.actorId
        ? await this.blocks.notHearingFrom(data.actorId)
        : [];
      const recipientIds = data.recipientIds.filter(
        (id) => !hidden.includes(id),
      );
      if (recipientIds.length === 0) return;
      ids = await this.repository.createForRecipients({
        ...data,
        recipientIds,
      });
    } catch (error) {
      // The change that caused the notification is saved already; failing
      // the request now would tell the user it did not happen.
      this.logger.error(
        `Could not record a ${data.type} notification for ${data.recipientIds.length} recipient(s)`,
        error instanceof Error ? error.stack : String(error),
      );
      return;
    }
    if (!withEmail) return;
    try {
      // The e-mails are made of the rows just written (ADR-0018).
      await this.emails.queueFor(ids);
    } catch (error) {
      // The bell has them; only the e-mail is missing.
      this.logger.error(
        `Could not queue the e-mails of a ${data.type} notification for ${ids.length} recipient(s)`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
