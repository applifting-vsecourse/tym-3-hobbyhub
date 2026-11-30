import {
  cancelViolations,
  CARD_VERIFICATION_AMOUNT,
  cardChangeViolations,
  checkoutViolations,
  hasPremiumAt,
  Payment,
  PaymentType,
  periodPaidAt,
  PREMIUM_CURRENCY,
  PREMIUM_MONTHLY_PRICE,
  resumeViolations,
  Subscription,
  SubscriptionViolation,
} from '@/modules/subscription/domain/subscription';
import { SubscriptionRepository } from '@/modules/subscription/repositories/subscription.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import {
  CheckoutOutcome,
  PaymentGateway,
} from '@/shared/payment-gateway/payment-gateway';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

const VIOLATION_MESSAGES: Record<SubscriptionViolation, string> = {
  ALREADY_SUBSCRIBED: 'The subscription is active already',
  NOT_SUBSCRIBED: 'There is no active subscription',
  ALREADY_CANCELLED: 'The subscription is cancelled already',
  NOT_CANCELLED: 'The subscription is not cancelled',
};

const assertNoViolations = (violations: SubscriptionViolation[]): void => {
  if (violations.length === 0) return;
  throw new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: violations.map((violation) => VIOLATION_MESSAGES[violation]),
    violations,
  });
};

// What the gateway's page says the user pays for.
const CHECKOUT_DESCRIPTION = 'HobbyHub Premium – 1 month';
const VERIFICATION_DESCRIPTION = 'HobbyHub Premium – card verification';
// Where the gateway sends the user back; the frontend's page of premium.
export const PREMIUM_PAGE_PATH = '/premium';

/** What the payment the user came back with was for. */
export type CheckoutPurpose = 'SUBSCRIPTION' | 'CARD_CHANGE';

/** The user's own view of premium. */
export type SubscriptionView = {
  isPremium: boolean;
  subscription: Subscription | null;
};

// #297, ADR-0032: buying, cancelling and resuming premium. Payments go
// through the gateway; the user always comes from the session, and a
// payment is decided only from the result the gateway signed.
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly gateway: PaymentGateway,
    private readonly config: Config,
  ) {}

  async getMine(
    user: Identity,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    const subscription = await this.repository.findSubscription(user.id);
    return { isPremium: hasPremiumAt(subscription, now), subscription };
  }

  listMyPayments(user: Identity): Promise<Payment[]> {
    return this.repository.listPayments(user.id);
  }

  /** Starts a payment; the user finishes it on the gateway's page. */
  async startCheckout(user: Identity): Promise<{ redirectUrl: string }> {
    const subscription = await this.repository.findSubscription(user.id);
    assertNoViolations(checkoutViolations(subscription));
    return this.checkout(user, 'INITIAL', PREMIUM_MONTHLY_PRICE);
  }

  /**
   * Starts changing the card the renewals are charged to: 1 Kč charged at
   * the gateway to check the new card, refunded once it went through.
   */
  async startCardChange(
    user: Identity,
    now: Date = new Date(),
  ): Promise<{ redirectUrl: string }> {
    const subscription = await this.repository.findSubscription(user.id);
    assertNoViolations(cardChangeViolations(subscription, now));
    return this.checkout(user, 'CARD_VERIFICATION', CARD_VERIFICATION_AMOUNT);
  }

  private async checkout(
    user: Identity,
    type: PaymentType,
    amount: number,
  ): Promise<{ redirectUrl: string }> {
    const isVerification = type === 'CARD_VERIFICATION';
    const payment = await this.repository.createPendingPayment({
      userId: user.id,
      type,
      amount,
      currency: PREMIUM_CURRENCY,
    });
    const checkout = await this.gateway.createCheckout({
      reference: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      description: isVerification
        ? VERIFICATION_DESCRIPTION
        : CHECKOUT_DESCRIPTION,
      isVerification,
      returnUrl: `${this.config.frontendUrl}${PREMIUM_PAGE_PATH}`,
    });
    await this.repository.setCheckoutId(payment.id, checkout.checkoutId);
    return { redirectUrl: checkout.redirectUrl };
  }

  /**
   * Decides the payment from the result the gateway sent back with the user.
   * Bringing the same result again changes nothing.
   */
  async completeCheckout(
    user: Identity,
    token: string,
    now: Date = new Date(),
  ): Promise<
    SubscriptionView & { outcome: CheckoutOutcome; purpose: CheckoutPurpose }
  > {
    const result = await this.gateway.verifyCheckoutResult(token);
    if (!result) {
      throw new BadRequestException('The payment result is not valid');
    }
    const payment = await this.repository.findPayment(result.reference);
    // Someone else's payment does not exist for the user.
    if (!payment || payment.userId !== user.id) {
      throw new NotFoundException('Payment not found');
    }

    const decision = {
      outcome: result.outcome,
      gatewayPaymentId: result.gatewayPaymentId,
      paymentMethodId: result.paymentMethodId,
      cardLast4: result.cardLast4,
    };

    if (payment.type === 'CARD_VERIFICATION') {
      const decided = await this.repository.decideCardVerification({
        paymentId: payment.id,
        userId: user.id,
        decision,
        now,
      });
      // Refunded once, by whoever decided it; the same result again does not
      // refund twice.
      if (
        decided &&
        result.outcome === 'SUCCEEDED' &&
        result.gatewayPaymentId
      ) {
        await this.refundVerification(payment, result.gatewayPaymentId);
      }
      return {
        outcome: result.outcome,
        purpose: 'CARD_CHANGE',
        ...(await this.getMine(user, now)),
      };
    }

    await this.repository.decidePayment({
      paymentId: payment.id,
      userId: user.id,
      decision,
      periodFor: (subscription) => periodPaidAt(subscription, now),
      expireOnFailure: false,
      now,
    });
    return {
      outcome: result.outcome,
      purpose: 'SUBSCRIPTION',
      ...(await this.getMine(user, now)),
    };
  }

  // The card is changed already; a refund the gateway refused is logged for
  // someone to return by hand rather than undoing the change.
  private async refundVerification(
    payment: Payment,
    gatewayPaymentId: string,
  ): Promise<void> {
    try {
      await this.gateway.refund({
        gatewayPaymentId,
        amount: payment.amount,
        currency: payment.currency,
      });
    } catch (error) {
      this.logger.error(
        `Refund of card verification ${payment.id} failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /** No refund: premium runs to the end of the paid period. */
  async cancel(
    user: Identity,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    const subscription = await this.repository.findSubscription(user.id);
    assertNoViolations(cancelViolations(subscription, now));
    await this.repository.setCancelAtPeriodEnd(user.id, true);
    return this.getMine(user, now);
  }

  /** Takes a cancellation back while the paid period runs, without paying. */
  async resume(
    user: Identity,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    const subscription = await this.repository.findSubscription(user.id);
    assertNoViolations(resumeViolations(subscription, now));
    await this.repository.setCancelAtPeriodEnd(user.id, false);
    return this.getMine(user, now);
  }
}
