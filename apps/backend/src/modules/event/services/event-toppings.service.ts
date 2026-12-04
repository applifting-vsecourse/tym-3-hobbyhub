import { EventListItem } from '@/modules/event/domain/event';
import {
  ToppingAllowance,
  toppingAllowanceOf,
  ToppingViolation,
  toppingViolations,
} from '@/modules/event/domain/event-topping';
import { EventRepository } from '@/modules/event/repositories/event.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { BadRequestException, Injectable } from '@nestjs/common';
import { EventsService } from './events.service';

const VIOLATION_MESSAGES: Record<ToppingViolation, string> = {
  NOT_PREMIUM: 'Topping an event is part of HobbyHub Premium',
  NO_TOPPING_LEFT: 'Every topping of this premium month is spent',
  ALREADY_TOPPED: 'The event is topped already',
  EVENT_NOT_TOPPABLE:
    'Only a published public event that has not started can be topped',
};

// Messages plus the codes, so the client can say why in its language.
const toppingViolationsError = (
  violations: ToppingViolation[],
): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: violations.map((violation) => VIOLATION_MESSAGES[violation]),
    violations,
  });

// #298, ADR-0036: what the person may still top this month, and what they top.
export type ToppingOverview = {
  allowance: ToppingAllowance | null;
  events: EventListItem[];
};

// #298, ADR-0036: topping an event. Only its main organizer tops it, with a
// topping of their paid premium month; the topping lasts until the start.
@Injectable()
export class EventToppingsService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly eventsService: EventsService,
    private readonly premium: PremiumStatus,
  ) {}

  async getOverview(
    user: Identity,
    now: Date = new Date(),
  ): Promise<ToppingOverview> {
    const [allowance, events] = await Promise.all([
      this.getAllowance(user.id, now),
      this.eventRepository.getToppedEvents(user.id, now),
    ]);
    return { allowance, events };
  }

  async topEvent(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<ToppingAllowance> {
    // 404 for no such event, 403 for anyone but the main organizer.
    const event = await this.eventsService.getEventOfOrganizer(user, eventId);
    const month = await this.premium.paidPeriodAt(user.id, now);
    const [allowance, isTopped] = await Promise.all([
      this.allowanceIn(user.id, month),
      this.eventRepository.isTopped(eventId),
    ]);
    const violations = toppingViolations(
      { ...event, isTopped },
      allowance,
      now,
    );
    if (violations.length > 0 || !month) {
      throw toppingViolationsError(violations);
    }
    // The write repeats the checks: another tab may have spent the last one.
    const result = await this.eventRepository.topEvent(
      eventId,
      user.id,
      month,
      now,
    );
    if (!result.ok) throw toppingViolationsError([result.violation]);
    return (await this.allowanceIn(user.id, month))!;
  }

  private async getAllowance(
    userId: string,
    now: Date,
  ): Promise<ToppingAllowance | null> {
    return this.allowanceIn(
      userId,
      await this.premium.paidPeriodAt(userId, now),
    );
  }

  private async allowanceIn(
    userId: string,
    month: { start: Date; end: Date } | null,
  ): Promise<ToppingAllowance | null> {
    if (!month) return null;
    return toppingAllowanceOf(
      month,
      await this.eventRepository.countToppings(userId, month),
    );
  }
}
