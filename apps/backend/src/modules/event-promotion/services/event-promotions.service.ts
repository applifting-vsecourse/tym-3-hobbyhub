import {
  EventPromotionState,
  outcomeOfPromotionPayment,
  PAID_PROMOTION_CURRENCY,
  PAID_PROMOTION_PRICE,
  PAID_PROMOTIONS_PER_PERIOD,
  PaidPromotionViolation,
  paidPromotionViolations,
  promotionAreaOf,
  PromotionAudience,
  PromotionCheckoutOutcome,
  PROMOTIONS_PER_PERIOD,
  PromotionUsage,
  PromotionViolation,
  promotionViolations,
  remainingPaidPromotions,
  remainingPromotions,
  ShownRecipientCount,
  shownRecipientCount,
} from '@/modules/event-promotion/domain/event-promotion';
import { EventPromotionRepository } from '@/modules/event-promotion/repositories/event-promotion.repository';
import { Event } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { EmailSettingsService } from '@/modules/notification/services/email-settings.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { isAccountClosed } from '@/modules/subscription/domain/subscription';
import { SubscriptionRefundsService } from '@/modules/subscription/services/subscription-refunds.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { apiError } from '@/shared/http/api-error';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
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

const PAID_VIOLATION_MESSAGES: Record<PaidPromotionViolation, string> = {
  ALREADY_PROMOTED: VIOLATION_MESSAGES.ALREADY_PROMOTED,
  EVENT_NOT_PUBLISHED: VIOLATION_MESSAGES.EVENT_NOT_PUBLISHED,
  EVENT_HIDDEN: VIOLATION_MESSAGES.EVENT_HIDDEN,
  EVENT_NOT_PUBLIC: VIOLATION_MESSAGES.EVENT_NOT_PUBLIC,
  EVENT_STARTED: VIOLATION_MESSAGES.EVENT_STARTED,
  EVENT_FULL: VIOLATION_MESSAGES.EVENT_FULL,
  INCLUDED_PROMOTION_LEFT:
    'A promotion of this premium month is left; it is used instead of paying',
  PAID_LIMIT_REACHED:
    'No promotion over the limit is left to buy in the paid period',
  NO_RECIPIENTS: VIOLATION_MESSAGES.NO_RECIPIENTS,
  TOO_FEW_RECIPIENTS:
    'The promotion would reach too few people to be worth paying for',
};

// Messages plus the codes, so the client can say why in its language.
const violationsError = <V extends string>(
  violations: V[],
  messages: Record<V, string>,
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, { messages: messages });

type Period = { start: Date; end: Date };

// What the gateway's page says the user pays for.
const checkoutDescription = (title: string): string =>
  `HobbyHub – propagace akce ${title}`;

/** How paying for a promotion ended, on the event paid for. */
export type PromotionCheckoutCompletion = {
  outcome: PromotionCheckoutOutcome;
  eventId: string | null;
  // Whom the promotion reached; null unless it was promoted.
  recipients: ShownRecipientCount | null;
};

// ADR-0034: promoting an event. Only its main organizer, with premium of
// their own, and only with numbers about the people it reaches: never who.
// ADR-0043: once the month's are used, one more paid at the gateway.
@Injectable()
export class EventPromotionsService {
  private readonly logger = new Logger(EventPromotionsService.name);

  constructor(
    private readonly repository: EventPromotionRepository,
    private readonly events: EventsService,
    private readonly premium: PremiumStatus,
    private readonly blocks: UserBlockVisibility,
    private readonly notifications: NotificationsService,
    private readonly emailSettings: EmailSettingsService,
    private readonly gateway: PaymentGateway,
    private readonly refunds: SubscriptionRefundsService,
    private readonly config: Config,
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
    if (before.violations.length > 0) {
      throw violationsError(before.violations, VIOLATION_MESSAGES);
    }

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
        ? violationsError(violations, VIOLATION_MESSAGES)
        : apiError(HttpStatus.CONFLICT, ['EVENT_CHANGED'], {
            message: 'The event changed meanwhile, try again',
          });
    }
    await this.notifyPromoted(user, event, result.recipientIds);
    return this.stateOf(user, event, audience, period, now);
  }

  /**
   * ADR-0043: starts paying for one more promotion of the event once
   * the month's are used; the user pays on the gateway's page, which sends
   * them back to the event.
   */
  async startCheckout(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<{ redirectUrl: string }> {
    // The guard checks only the session; a blocked or deleted account must
    // not start paying while it lives (ADR-0032).
    if (isAccountClosed(await this.repository.findAccountStatus(user.id))) {
      throw apiError(HttpStatus.BAD_REQUEST, ['ACCOUNT_CLOSED'], {
        message: 'The account is closed',
      });
    }
    const { event, audience, period } = await this.load(user, eventId, now);
    const { paid } = await this.stateOf(user, event, audience, period, now);
    if (paid.violations.length > 0) {
      throw violationsError(paid.violations, PAID_VIOLATION_MESSAGES);
    }

    const payment = await this.repository.createPromotionPayment({
      userId: user.id,
      eventId,
      amount: PAID_PROMOTION_PRICE,
      currency: PAID_PROMOTION_CURRENCY,
    });
    const checkout = await this.gateway.createCheckout({
      reference: payment.id,
      amount: PAID_PROMOTION_PRICE,
      currency: PAID_PROMOTION_CURRENCY,
      description: checkoutDescription(event.title),
      purpose: 'EVENT_PROMOTION',
      // `pay` tells the detail whose result the gateway brings back: the
      // gateway adds `checkout` to it, for a topping too (ADR-0038).
      returnUrl: `${this.config.frontendUrl}/events/${encodeURIComponent(eventId)}?pay=promotion`,
    });
    await this.repository.setPromotionCheckoutId(
      payment.id,
      checkout.checkoutId,
    );
    return { redirectUrl: checkout.redirectUrl };
  }

  /**
   * ADR-0043: decides the payment from the result the gateway sent
   * back with the user, and promotes the event with it. Bringing the same
   * result again changes nothing and says what was decided. Paid for an event
   * that can no longer be promoted, the money is returned.
   */
  async completeCheckout(
    user: Identity,
    token: string,
    now: Date = new Date(),
  ): Promise<PromotionCheckoutCompletion> {
    const result = await this.gateway.verifyCheckoutResult(token);
    if (!result) {
      throw apiError(HttpStatus.BAD_REQUEST, ['PAYMENT_RESULT_INVALID'], {
        message: 'The payment result is not valid',
      });
    }
    const payment = await this.repository.findPromotionPayment(
      result.reference,
    );
    // Someone else's payment, or one for something else, does not exist here.
    if (!payment || payment.userId !== user.id) {
      throw new NotFoundException('Payment not found');
    }

    // An event the user may no longer promote (gone, no longer theirs) is
    // paid for in vain: the decision below refunds it.
    const loaded = payment.eventId
      ? await this.audienceOf(user, payment.eventId).catch((error) => {
          if (error instanceof HttpException) return null;
          throw error;
        })
      : null;
    const decided = await this.repository.decidePromotionPayment({
      paymentId: payment.id,
      userId: user.id,
      decision: {
        outcome: result.outcome,
        gatewayPaymentId: result.gatewayPaymentId,
        cardLast4: result.cardLast4,
      },
      audience: loaded?.audience ?? null,
      period: await this.premium.paidPeriodAt(user.id, now),
      now,
    });

    if (decided.kind === 'PROMOTED' && loaded) {
      await this.notifyPromoted(user, loaded.event, decided.recipientIds);
    }
    if (decided.kind === 'REFUND_DUE') {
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

    const outcome: PromotionCheckoutOutcome =
      decided.kind === 'PROMOTED'
        ? 'SUCCEEDED'
        : decided.kind === 'REFUND_DUE'
          ? 'REFUNDED'
          : decided.kind === 'NOT_PAID'
            ? result.outcome
            : // The same result brought again says what was decided first.
              (outcomeOfPromotionPayment(payment.status) ?? result.outcome);
    const promotion =
      outcome === 'SUCCEEDED' && payment.eventId
        ? await this.repository.findOfEvent(payment.eventId)
        : null;
    return {
      outcome,
      eventId: payment.eventId,
      recipients: promotion
        ? shownRecipientCount(promotion.recipientCount)
        : null,
    };
  }

  // For the premium page: what the user used of the paid month. Their own
  // only; the number of people reached as careful as everywhere else.
  async getUsage(
    user: Identity,
    now: Date = new Date(),
  ): Promise<PromotionUsage> {
    const period = await this.paidPeriodOf(user, now);
    const used = await this.repository.listUsed(user.id, period);
    const paidCount = used.filter((promotion) => promotion.isPaid).length;
    return {
      limit: PROMOTIONS_PER_PERIOD,
      remaining: remainingPromotions(used.length - paidCount),
      paidRemaining: remainingPaidPromotions(paidCount),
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
      throw apiError(HttpStatus.FORBIDDEN, ['PREMIUM_REQUIRED'], {
        message: 'Promoting an event needs premium',
      });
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
    const { event, audience } = await this.audienceOf(user, eventId);
    const period = await this.paidPeriodOf(user, now);
    return { event, audience, period };
  }

  private async audienceOf(
    user: Identity,
    eventId: string,
  ): Promise<{ event: Event; audience: PromotionAudience }> {
    const { organizerIds } = await this.events.getOrganizedEvent(eventId, user);
    const event = await this.events.getEventOfMainOrganizer(user, eventId);
    // A block either way, with any of the organizers: the event does not exist
    // for one side, and the other does not want to hear of it.
    const apart = await Promise.all(
      organizerIds.map((id) => this.blocks.notHearingFrom(id)),
    );
    // ADR-0060: the organizer has 50 people at most and may pay for them, so
    // nobody the e-mail would not reach takes a place among them.
    const notInterested = await this.emailSettings.usersWithout('PROMOTIONS');
    return {
      event,
      audience: {
        eventId,
        activityId: event.activity.id,
        area: promotionAreaOf(event),
        excludedUserIds: [
          ...new Set([...organizerIds, ...apart.flat(), ...notInterested]),
        ],
      },
    };
  }

  private notifyPromoted(
    user: Identity,
    event: Event,
    recipientIds: string[],
  ): Promise<void> {
    return this.notifications.notifyEventPromoted({
      event,
      activity: event.activity.name,
      city:
        event.venueType === 'ONLINE' ? null : (event.location?.city ?? null),
      recipientIds,
      promotedBy: user,
    });
  }

  private async stateOf(
    user: Identity,
    event: Event,
    audience: PromotionAudience,
    period: Period,
    now: Date,
  ): Promise<EventPromotionState> {
    const [promotion, used, paidUsed] = await Promise.all([
      this.repository.findOfEvent(event.id),
      this.repository.countUsed(user.id, period),
      this.repository.countPaidUsed(user.id, period),
    ]);
    const recipientCount = promotion
      ? promotion.recipientCount
      : (await this.repository.findRecipientIds(audience, now)).length;
    const remaining = remainingPromotions(used);
    const paidRemaining = remainingPaidPromotions(paidUsed);
    const isPromoted = promotion !== null;
    return {
      promotedAt: promotion?.createdAt ?? null,
      recipients: shownRecipientCount(recipientCount),
      violations: promotionViolations(
        event,
        { isPromoted, remaining, recipientCount },
        now,
      ),
      limit: PROMOTIONS_PER_PERIOD,
      remaining,
      periodEndsAt: period.end,
      paid: {
        price: {
          amount: PAID_PROMOTION_PRICE,
          currency: PAID_PROMOTION_CURRENCY,
        },
        limit: PAID_PROMOTIONS_PER_PERIOD,
        remaining: paidRemaining,
        violations: paidPromotionViolations(
          event,
          { isPromoted, remaining, paidRemaining, recipientCount },
          now,
        ),
      },
    };
  }
}
