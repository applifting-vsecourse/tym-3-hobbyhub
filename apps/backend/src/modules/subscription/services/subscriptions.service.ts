import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  accountViolations,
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
  PremiumIntro,
  resumeViolations,
  Subscription,
  SubscriptionViolation,
  teaserHiddenUntil,
} from '@/modules/subscription/domain/subscription';
import { SubscriptionRepository } from '@/modules/subscription/repositories/subscription.repository';
import { SubscriptionRefundsService } from '@/modules/subscription/services/subscription-refunds.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { apiError } from '@/shared/http/api-error';
import {
  CheckoutOutcome,
  PaymentGateway,
} from '@/shared/payment-gateway/payment-gateway';
import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

const VIOLATION_MESSAGES: Record<SubscriptionViolation, string> = {
  ALREADY_SUBSCRIBED: 'The subscription is active already',
  NOT_SUBSCRIBED: 'There is no active subscription',
  ALREADY_CANCELLED: 'The subscription is cancelled already',
  NOT_CANCELLED: 'The subscription is not cancelled',
  ACCOUNT_CLOSED: 'The account is blocked or deleted',
};

const assertNoViolations = (violations: SubscriptionViolation[]): void => {
  if (violations.length === 0) return;
  throw apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: VIOLATION_MESSAGES,
  });
};

// What the gateway's page says the user pays for.
const CHECKOUT_DESCRIPTION = 'HobbyHub Premium – 1 month';
const VERIFICATION_DESCRIPTION = 'HobbyHub Premium – card verification';
// Where the gateway sends the user back; the frontend's page of premium.
export const PREMIUM_PAGE_PATH = '/premium';

/** What the payment the user came back with was for. */
export type CheckoutPurpose = 'SUBSCRIPTION' | 'CARD_CHANGE';

/**
 * How the payment ended: as the gateway decided, or REFUNDED when it went
 * through for a period paid already (another tab paid first) and is returned.
 */
export type CompletionOutcome = CheckoutOutcome | 'REFUNDED';

/** The user's own view of premium. */
export type SubscriptionView = {
  isPremium: boolean;
  subscription: Subscription | null;
  /** ADR-0041: the offer of premium stays hidden until then; null = may show. */
  teaserHiddenUntil: Date | null;
  /** ADR-0057: the introductions the user has closed, never shown again. */
  seenIntros: PremiumIntro[];
};

// ADR-0032: buying, cancelling and resuming premium. Payments go
// through the gateway; the user always comes from the session, and a
// payment is decided only from the result the gateway signed.
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly gateway: PaymentGateway,
    private readonly refunds: SubscriptionRefundsService,
    private readonly config: Config,
    private readonly notifications: NotificationsService,
  ) {}

  async getMine(
    user: Identity,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    const [subscription, dismissedAt, seenIntros] = await Promise.all([
      this.repository.findSubscription(user.id),
      this.repository.findTeaserDismissal(user.id),
      this.repository.findSeenIntros(user.id),
    ]);
    return {
      isPremium: hasPremiumAt(subscription, now),
      subscription,
      teaserHiddenUntil: teaserHiddenUntil(dismissedAt ?? null, now),
      seenIntros,
    };
  }

  /**
   * ADR-0041: the user closed the card that offers premium; it stays
   * away for a week on every device. Closing it again moves the week on.
   */
  async dismissTeaser(
    user: Identity,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    await this.repository.saveTeaserDismissal(user.id, now);
    return this.getMine(user, now);
  }

  /** ADR-0057: the user closed an introduction; it is gone on every device. */
  async markIntroSeen(
    user: Identity,
    intro: PremiumIntro,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    await this.repository.saveIntroSeen(user.id, intro);
    return this.getMine(user, now);
  }

  listMyPayments(user: Identity): Promise<Payment[]> {
    return this.repository.listPayments(user.id);
  }

  /** Starts a payment; the user finishes it on the gateway's page. */
  async startCheckout(
    user: Identity,
    now: Date = new Date(),
  ): Promise<{ redirectUrl: string }> {
    await this.assertAccountOpen(user);
    const subscription = await this.repository.findSubscription(user.id);
    assertNoViolations(checkoutViolations(subscription, now));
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
    await this.assertAccountOpen(user);
    const subscription = await this.repository.findSubscription(user.id);
    assertNoViolations(cardChangeViolations(subscription, now));
    return this.checkout(user, 'CARD_VERIFICATION', CARD_VERIFICATION_AMOUNT);
  }

  // The guard checks only the session; a blocked or deleted account must not
  // start paying, nor take back a cancellation, while its session lives.
  // Paying for a topping asks the same.
  async assertAccountOpen(user: Identity): Promise<void> {
    assertNoViolations(
      accountViolations(await this.repository.findAccountStatus(user.id)),
    );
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
      purpose: isVerification ? 'CARD_VERIFICATION' : 'PREMIUM',
      returnUrl: `${this.config.frontendUrl}${PREMIUM_PAGE_PATH}`,
    });
    await this.repository.setCheckoutId(payment.id, checkout.checkoutId);
    return { redirectUrl: checkout.redirectUrl };
  }

  /**
   * Decides the payment from the result the gateway sent back with the user.
   * Bringing the same result again changes nothing. Money that went through
   * for nothing — the card verification, a second checkout when another tab
   * paid first — is refunded.
   */
  async completeCheckout(
    user: Identity,
    token: string,
    now: Date = new Date(),
  ): Promise<
    SubscriptionView & {
      outcome: CompletionOutcome;
      purpose: CheckoutPurpose;
    }
  > {
    const result = await this.gateway.verifyCheckoutResult(token);
    if (!result) {
      throw apiError(HttpStatus.BAD_REQUEST, ['PAYMENT_RESULT_INVALID'], {
        message: 'The payment result is not valid',
      });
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
      // refund twice. A refund the gateway refused waits for the hourly job.
      if (
        decided !== 'ALREADY_DECIDED' &&
        result.outcome === 'SUCCEEDED' &&
        result.gatewayPaymentId
      ) {
        await this.refunds.refund({
          paymentId: payment.id,
          gatewayPaymentId: result.gatewayPaymentId,
          amount: payment.amount,
          currency: payment.currency,
        });
      }
      // ADR-0042: a new card for the renewals, told once; mail too, in
      // case it was not the owner who changed it. Only a card actually saved:
      // a subscription that stopped renewing meanwhile keeps the old one.
      if (decided === 'CARD_SAVED') {
        await this.notifications.notifyPremium({
          type: 'PREMIUM_CARD_CHANGED',
          owner: user,
          premiumUntil: null,
        });
      }
      return {
        outcome: result.outcome,
        purpose: 'CARD_CHANGE',
        ...(await this.getMine(user, now)),
      };
    }

    const decided = await this.repository.decidePayment({
      paymentId: payment.id,
      userId: user.id,
      decision,
      // Paid in two tabs: the one decided second finds premium running.
      isPayable: (subscription) =>
        checkoutViolations(subscription, now).length === 0,
      periodFor: (subscription) => periodPaidAt(subscription, now),
      expireOnFailure: false,
      now,
    });
    if (decided === 'REFUND_DUE') {
      if (result.gatewayPaymentId) {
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
    const view = await this.getMine(user, now);
    // ADR-0042: premium bought, told once, by whoever decided it.
    if (decided === 'APPLIED' && result.outcome === 'SUCCEEDED') {
      await this.notifications.notifyPremium({
        type: 'PREMIUM_PAID',
        owner: user,
        premiumUntil: view.subscription?.currentPeriodEnd ?? null,
      });
    }
    // The same result brought again says what was decided the first time.
    const isRefunded =
      decided === 'REFUND_DUE' ||
      (decided === 'ALREADY_DECIDED' &&
        (payment.status === 'REFUND_PENDING' || payment.status === 'REFUNDED'));
    return {
      outcome: isRefunded ? 'REFUNDED' : result.outcome,
      purpose: 'SUBSCRIPTION',
      ...view,
    };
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
    await this.assertAccountOpen(user);
    const subscription = await this.repository.findSubscription(user.id);
    assertNoViolations(resumeViolations(subscription, now));
    await this.repository.setCancelAtPeriodEnd(user.id, false);
    return this.getMine(user, now);
  }
}
