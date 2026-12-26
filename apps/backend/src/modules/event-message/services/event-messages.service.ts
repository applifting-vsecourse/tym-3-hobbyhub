import {
  EVENT_MESSAGES_PER_WINDOW,
  EventMessageViolation,
  eventMessageViolations,
  EventMessagingState,
  MessageRecipient,
  messageRecipients,
  messageWindowStart,
  nextMessageAllowedAt,
  remainingMessages,
  SentEventMessage,
} from '@/modules/event-message/domain/event-message';
import { EventMessageRepository } from '@/modules/event-message/repositories/event-message.repository';
import { Event } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { apiError } from '@/shared/http/api-error';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const VIOLATION_MESSAGES: Record<EventMessageViolation, string> = {
  EVENT_NOT_PUBLISHED: 'The event is a draft and has no participants',
  EVENT_CANCELLED: 'The event was cancelled',
  EVENT_FINISHED: 'The event is over',
  EVENT_HIDDEN: 'An administrator hid the event',
  NO_RECIPIENTS: 'The event has no approved participant to write to',
  LIMIT_REACHED: `The event sent ${EVENT_MESSAGES_PER_WINDOW} messages in the last 24 hours`,
  RECIPIENT_NOT_PARTICIPANT:
    'Every recipient must be an approved participant of the event',
};

// The messages plus the codes, so the client can say why in its language,
// and when the next message may go once the limit is reached.
const violationsError = (
  violations: EventMessageViolation[],
  nextAllowedAt: Date | null = null,
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: VIOLATION_MESSAGES,
    ...(nextAllowedAt
      ? { details: { nextAllowedAt: nextAllowedAt.toISOString() } }
      : {}),
  });

type Loaded = {
  event: Event;
  recipients: MessageRecipient[];
  sentAtInWindow: Date[];
};

// ADR-0040: an organizer, co-organizers included, writes to the approved
// participants of their event. Who writes is the session; whom it may reach
// the server decides, the request only picks among them.
@Injectable()
export class EventMessagesService {
  constructor(
    private readonly repository: EventMessageRepository,
    private readonly events: EventsService,
    private readonly blocks: UserBlockVisibility,
    private readonly notifications: NotificationsService,
  ) {}

  async getState(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<EventMessagingState> {
    const { event, recipients, sentAtInWindow } = await this.load(
      user,
      eventId,
      now,
    );
    return {
      recipients,
      violations: eventMessageViolations(
        event,
        {
          recipientCount: recipients.length,
          sentInWindow: sentAtInWindow.length,
        },
        now,
      ),
      limit: EVENT_MESSAGES_PER_WINDOW,
      remaining: remainingMessages(sentAtInWindow.length),
      nextAllowedAt: nextMessageAllowedAt(sentAtInWindow),
    };
  }

  async send(
    user: Identity,
    eventId: string,
    input: {
      message: string;
      recipientIds?: string[];
      pollOptions?: string[];
    },
    now: Date = new Date(),
  ): Promise<SentEventMessage> {
    const { event, recipients, sentAtInWindow } = await this.load(
      user,
      eventId,
      now,
    );
    const violations = eventMessageViolations(
      event,
      {
        recipientCount: recipients.length,
        sentInWindow: sentAtInWindow.length,
      },
      now,
    );
    if (violations.length > 0) {
      throw violationsError(violations, nextMessageAllowedAt(sentAtInWindow));
    }
    const picked = messageRecipients(
      recipients.map((recipient) => recipient.id),
      input.recipientIds,
    );
    if (!picked.ok) throw violationsError([picked.violation]);

    const result = await this.repository.create({
      eventId,
      senderId: user.id,
      body: input.message,
      recipientCount: picked.recipientIds.length,
      // ADR-0052: who reads it on the board.
      pickedIds: input.recipientIds ? picked.recipientIds : null,
      pollOptions: input.pollOptions ?? [],
      windowStart: messageWindowStart(now),
      limit: EVENT_MESSAGES_PER_WINDOW,
      now,
    });
    if (!result.ok) {
      // Another organizer's message got there first.
      throw violationsError(
        ['LIMIT_REACHED'],
        nextMessageAllowedAt(result.sentAtInWindow),
      );
    }
    // Nobody got a message whose notifications failed, so it must not cost
    // the organizers one of their messages: take it back and let them retry.
    try {
      await this.notifications.notifyEventMessage({
        event,
        message: input.message,
        recipientIds: picked.recipientIds,
        sentBy: user,
      });
    } catch (error) {
      await this.repository.delete(result.message.id);
      throw error;
    }
    return {
      id: result.message.id,
      createdAt: result.message.createdAt,
      recipientCount: picked.recipientIds.length,
      remaining: remainingMessages(result.sentAtInWindow.length),
      nextAllowedAt: nextMessageAllowedAt(result.sentAtInWindow),
    };
  }

  // To anyone but its organizers the event does not exist (404). Whom the
  // sender may write to: the approved participants, without the sender, the
  // people whose content does not exist for the sender (they are not on the
  // sender's list either) and the people who must not hear from the sender.
  // So the count the sender sees is the count that got it.
  private async load(
    user: Identity,
    eventId: string,
    now: Date,
  ): Promise<Loaded> {
    const event = await this.events.getManagedEvent(user, eventId);
    const [hidden, notHearing, sentAtInWindow] = await Promise.all([
      this.blocks.hiddenFor(user.id),
      this.blocks.notHearingFrom(user.id),
      this.repository.findSentAtSince(eventId, messageWindowStart(now)),
    ]);
    const recipients = await this.repository.findApprovedParticipants(eventId, [
      ...new Set([user.id, ...hidden, ...notHearing]),
    ]);
    return { event, recipients, sentAtInWindow };
  }
}
