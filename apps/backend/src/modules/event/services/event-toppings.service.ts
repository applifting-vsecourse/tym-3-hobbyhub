import {
  PAID_TOPPING_CURRENCY,
  PAID_TOPPING_PRICE,
  paidToppingViolations,
  ToppedEvent,
  ToppingAllowance,
  toppingAllowanceOf,
  ToppingPaymentStatus,
  ToppingViolation,
  toppingViolations,
} from '@/modules/event/domain/event-topping';
import { EventToppingRepository } from '@/modules/event/repositories/event-topping.repository';
import { SubscriptionRefundsService } from '@/modules/subscription/services/subscription-refunds.service';
import { SubscriptionsService } from '@/modules/subscription/services/subscriptions.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { apiError } from '@/shared/http/api-error';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { PremiumStatus } from '@/shared/premium/premium-status';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventsService } from './events.service';

const VIOLATION_MESSAGES: Record<ToppingViolation, string> = {
  NOT_PREMIUM: 'Topping an event is part of HobbyHub Premium',
  NO_TOPPING_LEFT: 'Every topping of this premium month is spent',
  ALREADY_TOPPED: 'The event is topped already',
  EVENT_NOT_TOPPABLE:
    'Only a published public event that has not started can be topped',
  INCLUDED_TOPPING_LEFT:
    'A topping of this premium month is left; it is used instead of paying',
};

// Messages plus the codes, so the client can say why in its language.
const toppingViolationsError = (
  violations: ToppingViolation[],
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: VIOLATION_MESSAGES,
  });

// ADR-0037: what the person may still top this month, and what they top.
// ADR-0038: and what one more topping costs once those are spent.
export type ToppingOverview = {
  allowance: ToppingAllowance | null;
  events: ToppedEvent[];
  price: { amount: number; currency: string };
};

/**
 * ADR-0038: how paying for a topping ended: as the gateway decided
 * (SUCCEEDED means topped), or REFUNDED when it was paid but the event could
 * no longer be topped, so the money is returned.
 */
export type ToppingCheckoutOutcome =
  'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

const outcomeOfStatus = (
  status: ToppingPaymentStatus,
): ToppingCheckoutOutcome | null => {
  switch (status) {
    case 'SUCCEEDED':
    case 'FAILED':
    case 'CANCELLED':
      return status;
    case 'REFUND_PENDING':
    case 'REFUNDED':
      return 'REFUNDED';
    case 'PENDING':
      return null;
  }
};

// What the gateway's page says the user pays for.
const checkoutDescription = (title: string): string =>
  `HobbyHub – topování akce ${title}`;

// ADR-0037: topping an event. Only its main organizer tops it, with a
// topping of their paid premium month; the topping lasts until the start.
// ADR-0038: once those are spent, with one paid for at the gateway.
@Injectable()
export class EventToppingsService {
  private readonly logger = new Logger(EventToppingsService.name);

  constructor(
    private readonly eventToppingRepository: EventToppingRepository,
    private readonly eventsService: EventsService,
    private readonly premium: PremiumStatus,
    private readonly gateway: PaymentGateway,
    private readonly refunds: SubscriptionRefundsService,
    private readonly subscriptions: SubscriptionsService,
    private readonly config: Config,
  ) {}

  async getOverview(
    user: Identity,
    now: Date = new Date(),
  ): Promise<ToppingOverview> {
    const [allowance, events] = await Promise.all([
      this.getAllowance(user.id, now),
      this.eventToppingRepository.getToppedEvents(user.id, now),
    ]);
    return {
      allowance,
      events,
      price: { amount: PAID_TOPPING_PRICE, currency: PAID_TOPPING_CURRENCY },
    };
  }

  async topEvent(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<ToppingAllowance> {
    // 404 for anyone who does not organize it, 403 for a co-organizer.
    const event = await this.eventsService.getEventOfMainOrganizer(
      user,
      eventId,
    );
    const month = await this.premium.paidPeriodAt(user.id, now);
    const [allowance, isTopped] = await Promise.all([
      this.allowanceIn(user.id, month),
      this.eventToppingRepository.isTopped(eventId),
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
    const result = await this.eventToppingRepository.topEvent(
      eventId,
      user.id,
      month,
      now,
    );
    if (!result.ok) throw toppingViolationsError([result.violation]);
    return (await this.allowanceIn(user.id, month))!;
  }

  /**
   * ADR-0038: starts paying for one more topping of the event; the
   * user pays on the gateway's page, which sends them back to the event.
   */
  async startCheckout(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<{ redirectUrl: string }> {
    // The guard checks only the session, like buying premium: a blocked or
    // deleted account must not start paying.
    await this.subscriptions.assertAccountOpen(user);
    // 404 for anyone who does not organize it, 403 for a co-organizer.
    const event = await this.eventsService.getEventOfMainOrganizer(
      user,
      eventId,
    );
    const [allowance, isTopped] = await Promise.all([
      this.getAllowance(user.id, now),
      this.eventToppingRepository.isTopped(eventId),
    ]);
    const violations = paidToppingViolations(
      { ...event, isTopped },
      allowance,
      now,
    );
    if (violations.length > 0) throw toppingViolationsError(violations);

    const payment = await this.eventToppingRepository.createToppingPayment({
      userId: user.id,
      eventId,
      amount: PAID_TOPPING_PRICE,
      currency: PAID_TOPPING_CURRENCY,
    });
    const checkout = await this.gateway.createCheckout({
      reference: payment.id,
      amount: PAID_TOPPING_PRICE,
      currency: PAID_TOPPING_CURRENCY,
      description: checkoutDescription(event.title),
      purpose: 'EVENT_TOPPING',
      returnUrl: `${this.config.frontendUrl}/events/${eventId}`,
    });
    await this.eventToppingRepository.setToppingCheckoutId(
      payment.id,
      checkout.checkoutId,
    );
    return { redirectUrl: checkout.redirectUrl };
  }

  /**
   * ADR-0038: decides the payment from the result the gateway sent
   * back with the user, and tops the event with it. Bringing the same result
   * again changes nothing and says what was decided. Paid for an event that
   * can no longer be topped, the money is returned.
   */
  async completeCheckout(
    user: Identity,
    token: string,
    now: Date = new Date(),
  ): Promise<{ outcome: ToppingCheckoutOutcome; eventId: string | null }> {
    const result = await this.gateway.verifyCheckoutResult(token);
    if (!result) {
      throw apiError(HttpStatus.BAD_REQUEST, ['PAYMENT_RESULT_INVALID'], {
        message: 'The payment result is not valid',
      });
    }
    const payment = await this.eventToppingRepository.findToppingPayment(
      result.reference,
    );
    // Someone else's payment, or one for something else, does not exist here.
    if (!payment || payment.userId !== user.id) {
      throw new NotFoundException('Payment not found');
    }

    const decided = await this.eventToppingRepository.decideToppingPayment({
      paymentId: payment.id,
      userId: user.id,
      decision: {
        outcome: result.outcome,
        gatewayPaymentId: result.gatewayPaymentId,
        cardLast4: result.cardLast4,
      },
      now,
    });
    if (decided === 'REFUND_DUE') {
      if (result.gatewayPaymentId) {
        // Never throws; one the gateway refused waits for the hourly job.
        await this.refunds.refund({
          paymentId: payment.id,
          gatewayPaymentId: result.gatewayPaymentId,
          amount: payment.amount,
          currency: payment.currency,
        });
      } else {
        this.logger.error(
          `Payment ${payment.id} is to be refunded but has no gateway id`,
        );
      }
    }

    const outcome: ToppingCheckoutOutcome =
      decided === 'TOPPED'
        ? 'SUCCEEDED'
        : decided === 'REFUND_DUE'
          ? 'REFUNDED'
          : decided === 'NOT_PAID'
            ? result.outcome
            : // The same result brought again says what was decided first.
              (outcomeOfStatus(payment.status) ?? result.outcome);
    return { outcome, eventId: payment.eventId };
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
      await this.eventToppingRepository.countToppings(userId, month),
    );
  }
}
