import { EventListItem } from '@/modules/event/domain/event';
import {
  PromotionAllowance,
  promotionAllowanceOf,
  PromotionViolation,
  promotionViolations,
} from '@/modules/event/domain/event-promotion';
import { EventRepository } from '@/modules/event/repositories/event.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { BadRequestException, Injectable } from '@nestjs/common';
import { EventsService } from './events.service';

const VIOLATION_MESSAGES: Record<PromotionViolation, string> = {
  NOT_PREMIUM: 'Topping an event is part of HobbyHub Premium',
  NO_PROMOTION_LEFT: 'Every promotion of this premium month is spent',
  ALREADY_PROMOTED: 'The event is topped already',
  EVENT_NOT_PROMOTABLE:
    'Only a published public event that has not started can be topped',
};

// Messages plus the codes, so the client can say why in its language.
const promotionViolationsError = (
  violations: PromotionViolation[],
): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: violations.map((violation) => VIOLATION_MESSAGES[violation]),
    violations,
  });

// #298, ADR-0034: what the person may still top this month, and what they top.
export type PromotionOverview = {
  allowance: PromotionAllowance | null;
  events: EventListItem[];
};

// #298, ADR-0034: topping an event. Only its main organizer tops it, with a
// promotion of their paid premium month; the promotion lasts until the start.
@Injectable()
export class EventPromotionsService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly eventsService: EventsService,
    private readonly premium: PremiumStatus,
  ) {}

  async getOverview(
    user: Identity,
    now: Date = new Date(),
  ): Promise<PromotionOverview> {
    const [allowance, events] = await Promise.all([
      this.getAllowance(user.id, now),
      this.eventRepository.getPromotedEvents(user.id, now),
    ]);
    return { allowance, events };
  }

  async promoteEvent(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<PromotionAllowance> {
    // 404 for no such event, 403 for anyone but the main organizer.
    const event = await this.eventsService.getEventOfOrganizer(user, eventId);
    const month = await this.premium.paidMonth(user.id, now);
    const [allowance, isPromoted] = await Promise.all([
      this.allowanceIn(user.id, month),
      this.eventRepository.isPromoted(eventId),
    ]);
    const violations = promotionViolations(
      { ...event, isPromoted },
      allowance,
      now,
    );
    if (violations.length > 0 || !month) {
      throw promotionViolationsError(violations);
    }
    // The write repeats the checks: another tab may have spent the last one.
    const result = await this.eventRepository.promoteEvent(
      eventId,
      user.id,
      month,
      now,
    );
    if (!result.ok) throw promotionViolationsError([result.violation]);
    return (await this.allowanceIn(user.id, month))!;
  }

  private async getAllowance(
    userId: string,
    now: Date,
  ): Promise<PromotionAllowance | null> {
    return this.allowanceIn(userId, await this.premium.paidMonth(userId, now));
  }

  private async allowanceIn(
    userId: string,
    month: { start: Date; end: Date } | null,
  ): Promise<PromotionAllowance | null> {
    if (!month) return null;
    return promotionAllowanceOf(
      month,
      await this.eventRepository.countPromotions(userId, month),
    );
  }
}
