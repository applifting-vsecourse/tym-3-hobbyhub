// #297, ADR-0032: HobbyHub Premium, a monthly subscription. Plain TypeScript:
// the price, the periods and the rules of buying, cancelling and renewing.

/** 99 Kč a month, in haléře. */
export const PREMIUM_MONTHLY_PRICE = 9900;
export const PREMIUM_CURRENCY = 'CZK';

/** A new card is verified by charging 1 Kč and refunding it at once. */
export const CARD_VERIFICATION_AMOUNT = 100;

/**
 * Renewals are charged this long before the period ends, so premium does not
 * drop out between two periods while the hourly job waits for its turn.
 */
export const RENEWAL_LEAD_MS = 60 * 60 * 1000;

export const SUBSCRIPTION_STATUSES = ['ACTIVE', 'EXPIRED'] as const;
// Whether the next period will be charged. It never ends premium: that is
// `currentPeriodEnd` alone.
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const PAYMENT_TYPES = [
  'INITIAL',
  'RENEWAL',
  'CARD_VERIFICATION',
] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export const PAYMENT_STATUSES = [
  'PENDING',
  'SUCCEEDED',
  'FAILED',
  'CANCELLED',
  'REFUNDED',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type Subscription = {
  userId: string;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  paymentMethodId: string | null;
  // The last four digits of the saved card; only the owner sees them.
  paymentMethodLast4: string | null;
};

export type Payment = {
  id: string;
  userId: string;
  type: PaymentType;
  status: PaymentStatus;
  amount: number;
  currency: string;
  periodStart: Date | null;
  periodEnd: Date | null;
  createdAt: Date;
  decidedAt: Date | null;
};

/** The single source of truth: premium runs to the end of the paid period. */
export const hasPremiumAt = (
  subscription: Pick<Subscription, 'currentPeriodEnd'> | null,
  now: Date,
): boolean =>
  subscription !== null &&
  subscription.currentPeriodEnd.getTime() > now.getTime();

/**
 * One calendar month later, in UTC. A day the next month lacks becomes its
 * last day: 31 January → 28 (29) February.
 */
export const addMonth = (date: Date): Date => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const result = new Date(date.getTime());
  result.setUTCFullYear(year, month, Math.min(date.getUTCDate(), lastDay));
  return result;
};

/**
 * The month a payment made `now` pays for: it starts where the paid period
 * ends, or now if it ended already, so no paid day is lost.
 */
export const nextPeriod = (
  subscription: Pick<Subscription, 'currentPeriodEnd'> | null,
  now: Date,
): { start: Date; end: Date } => {
  const start = hasPremiumAt(subscription, now)
    ? subscription!.currentPeriodEnd
    : now;
  return { start, end: addMonth(start) };
};

/**
 * What a payment made `now` does to the subscription: the month it pays for,
 * and where the subscription's current period then starts. A payment while
 * premium runs extends it; otherwise a new period starts.
 */
export type PaidPeriod = {
  start: Date;
  end: Date;
  currentPeriodStart: Date;
};

export const periodPaidAt = (
  subscription: Pick<
    Subscription,
    'currentPeriodStart' | 'currentPeriodEnd'
  > | null,
  now: Date,
): PaidPeriod => {
  const { start, end } = nextPeriod(subscription, now);
  return {
    start,
    end,
    currentPeriodStart:
      subscription && hasPremiumAt(subscription, now)
        ? subscription.currentPeriodStart
        : start,
  };
};

/** Whether the hourly job charges the next period of this subscription now. */
export const isRenewalDue = (
  subscription: Pick<
    Subscription,
    'status' | 'cancelAtPeriodEnd' | 'currentPeriodEnd'
  >,
  now: Date,
): boolean =>
  subscription.status === 'ACTIVE' &&
  !subscription.cancelAtPeriodEnd &&
  subscription.currentPeriodEnd.getTime() - now.getTime() <= RENEWAL_LEAD_MS;

/** Whether a cancelled subscription has run out and stops renewing for good. */
export const hasRunOut = (
  subscription: Pick<
    Subscription,
    'status' | 'cancelAtPeriodEnd' | 'currentPeriodEnd'
  >,
  now: Date,
): boolean =>
  subscription.status === 'ACTIVE' &&
  subscription.cancelAtPeriodEnd &&
  !hasPremiumAt(subscription, now);

export type SubscriptionViolation =
  | 'ALREADY_SUBSCRIBED'
  | 'NOT_SUBSCRIBED'
  | 'ALREADY_CANCELLED'
  | 'NOT_CANCELLED';

/**
 * Buying goes through the gateway when nothing renews: no subscription yet,
 * or one that expired (cancelled and run out, or a failed renewal). A
 * cancelled one still running is resumed instead, without paying.
 */
export const checkoutViolations = (
  subscription: Subscription | null,
): SubscriptionViolation[] =>
  subscription?.status === 'ACTIVE' ? ['ALREADY_SUBSCRIBED'] : [];

export const cancelViolations = (
  subscription: Subscription | null,
  now: Date,
): SubscriptionViolation[] => {
  if (
    subscription === null ||
    subscription.status !== 'ACTIVE' ||
    !hasPremiumAt(subscription, now)
  ) {
    return ['NOT_SUBSCRIBED'];
  }
  return subscription.cancelAtPeriodEnd ? ['ALREADY_CANCELLED'] : [];
};

/** A cancellation can be taken back while the paid period runs. */
export const resumeViolations = (
  subscription: Subscription | null,
  now: Date,
): SubscriptionViolation[] => {
  if (
    subscription === null ||
    subscription.status !== 'ACTIVE' ||
    !hasPremiumAt(subscription, now)
  ) {
    return ['NOT_SUBSCRIBED'];
  }
  return subscription.cancelAtPeriodEnd ? [] : ['NOT_CANCELLED'];
};

/**
 * The card the renewals are charged to can be changed while the
 * subscription renews, or is cancelled but still running. After a failed
 * renewal the user buys again, which saves the new card too.
 */
export const cardChangeViolations = (
  subscription: Subscription | null,
  now: Date,
): SubscriptionViolation[] =>
  subscription === null ||
  subscription.status !== 'ACTIVE' ||
  !hasPremiumAt(subscription, now)
    ? ['NOT_SUBSCRIBED']
    : [];
