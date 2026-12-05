import {
  EventPromotionState,
  promotionAreaOf,
  PromotionAudience,
  PROMOTIONS_PER_PERIOD,
  PromotionUsage,
  PromotionViolation,
  promotionViolations,
  remainingPromotions,
  shownRecipientCount,
} from '@/modules/event-promotion/domain/event-promotion';
import { EventPromotionRepository } from '@/modules/event-promotion/repositories/event-promotion.repository';
import { Event } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

const VIOLATION_MESSAGES: Record<PromotionViolation, string> = {
  ALREADY_PROMOTED: 'The event was promoted already',
  EVENT_NOT_PUBLISHED: 'The event is not published',
  EVENT_HIDDEN: 'An administrator hid the event',
  EVENT_NOT_PUBLIC: 'Only a public event can be promoted',
  EVENT_STARTED: 'The event has already started',
  EVENT_FULL: 'The event has no free seat',
  LIMIT_REACHED: 'No promotion is left in the paid period',
  NO_RECIPIENTS: 'There is nobody to promote the event to',
};

const violationsError = (
  violations: PromotionViolation[],
): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: violations.map((violation) => VIOLATION_MESSAGES[violation]),
    violations,
  });

type Period = { start: Date; end: Date };

// #300, ADR-0034: promoting an event. Only its main organizer, with premium of
// their own, and only with numbers about the people it reaches: never who.
@Injectable()
export class EventPromotionsService {
  constructor(
    private readonly repository: EventPromotionRepository,
    private readonly events: EventsService,
    private readonly premium: PremiumStatus,
    private readonly blocks: UserBlockVisibility,
    private readonly notifications: NotificationsService,
  ) {}

  async getState(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<EventPromotionState> {
    const { event, audience, period } = await this.load(user, eventId, now);
    return this.stateOf(user, event, audience, period, now);
  }

  async promote(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<EventPromotionState> {
    const { event, audience, period } = await this.load(user, eventId, now);
    const before = await this.stateOf(user, event, audience, period, now);
    if (before.violations.length > 0) throw violationsError(before.violations);

    const result = await this.repository.promote({
      promoterId: user.id,
      period,
      limit: PROMOTIONS_PER_PERIOD,
      audience,
      now,
    });
    if (!result.ok) {
      // Another request got there first, or the event changed meanwhile.
      const { violations } = await this.getState(user, eventId, now);
      throw violations.length > 0
        ? violationsError(violations)
        : new ConflictException('The event changed meanwhile, try again');
    }
    await this.notifications.notifyEventPromoted({
      event,
      activity: event.activity.name,
      city:
        event.venueType === 'ONLINE' ? null : (event.location?.city ?? null),
      recipientIds: result.recipientIds,
      promotedBy: user,
    });
    return this.stateOf(user, event, audience, period, now);
  }

  // For the premium page: what the user used of the paid month. Their own
  // only; the number of people reached as careful as everywhere else.
  async getUsage(
    user: Identity,
    now: Date = new Date(),
  ): Promise<PromotionUsage> {
    const period = await this.paidPeriodOf(user, now);
    const used = await this.repository.listUsed(user.id, period);
    return {
      limit: PROMOTIONS_PER_PERIOD,
      remaining: remainingPromotions(used.length),
      periodEndsAt: period.end,
      promotions: used.map(({ recipientCount, ...promotion }) => ({
        ...promotion,
        recipients: shownRecipientCount(recipientCount),
      })),
    };
  }

  private async paidPeriodOf(user: Identity, now: Date): Promise<Period> {
    const period = await this.premium.paidPeriodAt(user.id, now);
    if (!period) {
      throw new ForbiddenException('Promoting an event needs premium');
    }
    return period;
  }

  // To anyone but its organizers the event does not exist (404); a
  // co-organizer, and an organizer without premium, is refused (403).
  private async load(
    user: Identity,
    eventId: string,
    now: Date,
  ): Promise<{ event: Event; audience: PromotionAudience; period: Period }> {
    const { organizerIds } = await this.events.getOrganizedEvent(eventId, user);
    const event = await this.events.getEventOfOrganizer(user, eventId);
    const period = await this.paidPeriodOf(user, now);
    // A block either way, with any of the organizers: the event does not exist
    // for one side, and the other does not want to hear of it (#239, #65).
    const apart = await Promise.all(
      organizerIds.map((id) => this.blocks.notHearingFrom(id)),
    );
    return {
      event,
      period,
      audience: {
        eventId,
        activityId: event.activity.id,
        area: promotionAreaOf(event),
        excludedUserIds: [...new Set([...organizerIds, ...apart.flat()])],
      },
    };
  }

  private async stateOf(
    user: Identity,
    event: Event,
    audience: PromotionAudience,
    period: Period,
    now: Date,
  ): Promise<EventPromotionState> {
    const [promotion, used] = await Promise.all([
      this.repository.findOfEvent(event.id),
      this.repository.countUsed(user.id, period),
    ]);
    const recipientCount = promotion
      ? promotion.recipientCount
      : (await this.repository.findRecipientIds(audience, now)).length;
    const remaining = remainingPromotions(used);
    return {
      promotedAt: promotion?.createdAt ?? null,
      recipients: shownRecipientCount(recipientCount),
      violations: promotionViolations(
        event,
        { isPromoted: promotion !== null, remaining, recipientCount },
        now,
      ),
      limit: PROMOTIONS_PER_PERIOD,
      remaining,
      periodEndsAt: period.end,
    };
  }
}
