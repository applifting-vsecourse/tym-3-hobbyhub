// ADR-0032: HobbyHub Premium, a monthly subscription. Plain TypeScript:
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

/**
 * ADR-0042: a cancelled subscription is told this long before premium
 * ends that it will, once per period.
 */
export const ENDING_NOTICE_LEAD_MS = 3 * 24 * 60 * 60 * 1000;

export const SUBSCRIPTION_STATUSES = ['ACTIVE', 'EXPIRED'] as const;
// Whether the next period will be charged. It never ends premium: that is
// `currentPeriodEnd` alone.
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const PAYMENT_TYPES = [
  'INITIAL',
  'RENEWAL',
  'CARD_VERIFICATION',
  // ADR-0038: one topping of one event over the monthly limit.
  'EVENT_TOPPING',
  // ADR-0043: one promotion of one event over the monthly limit.
  'EVENT_PROMOTION',
] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export const PAYMENT_STATUSES = [
  'PENDING',
  'SUCCEEDED',
  'FAILED',
  'CANCELLED',
  // Went through but pays for nothing (a card verification, a second payment
  // for a period paid already): returned to the payer. REFUND_PENDING until
  // the gateway takes the refund.
  'REFUND_PENDING',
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
  // Null once the owner has deleted the account (ADR-0036): the record
  // stays as an accounting document.
  userId: string | null;
  type: PaymentType;
  status: PaymentStatus;
  amount: number;
  currency: string;
  periodStart: Date | null;
  periodEnd: Date | null;
  createdAt: Date;
  decidedAt: Date | null;
  // ADR-0058: the card that paid; null when it is not known.
  cardLast4: string | null;
  // ADR-0038: the event an EVENT_TOPPING (or an EVENT_PROMOTION)
  // paid for; null otherwise, or
  // once the event is gone.
  event: { id: string; title: string; startAt: Date } | null;
};

/** The single source of truth: premium runs to the end of the paid period. */
export const hasPremiumAt = (
  subscription: Pick<Subscription, 'currentPeriodEnd'> | null,
  now: Date,
): boolean =>
  subscription !== null &&
  subscription.currentPeriodEnd.getTime() > now.getTime();

/**
 * ADR-0041: once the user closes the card that offers premium on their
 * own event, it stays away this long, on every device.
 */
export const PREMIUM_TEASER_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Until when the offer of premium stays hidden after it was closed at
 * `dismissedAt`; null when it may show (never closed, or the week is over).
 */
export const teaserHiddenUntil = (
  dismissedAt: Date | null,
  now: Date,
): Date | null => {
  if (!dismissedAt) return null;
  const until = new Date(dismissedAt.getTime() + PREMIUM_TEASER_SNOOZE_MS);
  return until.getTime() > now.getTime() ? until : null;
};

/**
 * ADR-0057: the features that introduce themselves the first time a member
 * meets them. Closed once, an introduction never comes back.
 */
export const PREMIUM_INTROS = ['COMPOSITION', 'STATISTICS'] as const;
export type PremiumIntro = (typeof PREMIUM_INTROS)[number];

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
  | 'NOT_CANCELLED'
  | 'ACCOUNT_CLOSED';

export type AccountStatus = 'ACTIVE' | 'RESTRICTED' | 'BLOCKED' | 'DELETED';

/** A blocked or deleted account pays for nothing and renews nothing. */
export const isAccountClosed = (status: AccountStatus | null): boolean =>
  status === null || status === 'BLOCKED' || status === 'DELETED';

export const accountViolations = (
  status: AccountStatus | null,
): SubscriptionViolation[] =>
  isAccountClosed(status) ? ['ACCOUNT_CLOSED'] : [];

/**
 * Buying goes through the gateway whenever premium does not run: no
 * subscription yet, one that expired (cancelled and run out, or a failed
 * renewal), or one still marked active whose period ended before the hourly
 * job got to it. A renewing or cancelled one that still runs is not bought
 * again; a cancelled one is resumed instead, without paying.
 *
 * Checked again when the payment is decided: a second checkout paid in
 * another tab finds premium running and is refunded, not added on.
 */
export const checkoutViolations = (
  subscription: Subscription | null,
  now: Date,
): SubscriptionViolation[] =>
  subscription?.status === 'ACTIVE' && hasPremiumAt(subscription, now)
    ? ['ALREADY_SUBSCRIBED']
    : [];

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

/**
 * ADR-0042: whether the owner of a cancelled subscription is to be told
 * now that premium ends soon: it still runs, ends within the lead, and the
 * notice has not gone out for this period end yet (`endingNoticeFor`).
 */
export const isEndingNoticeDue = (
  subscription: Pick<
    Subscription,
    'status' | 'cancelAtPeriodEnd' | 'currentPeriodEnd'
  > & { endingNoticeFor: Date | null },
  now: Date,
): boolean =>
  subscription.status === 'ACTIVE' &&
  subscription.cancelAtPeriodEnd &&
  hasPremiumAt(subscription, now) &&
  subscription.currentPeriodEnd.getTime() - now.getTime() <=
    ENDING_NOTICE_LEAD_MS &&
  subscription.endingNoticeFor?.getTime() !==
    subscription.currentPeriodEnd.getTime();
