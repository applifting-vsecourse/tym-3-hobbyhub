import { approximatePosition } from '@/modules/event/domain/approximate-position';
import { Event, GeoPoint } from '@/modules/event/domain/event';

// #300, ADR-0034: an organizer with premium has their event sent to people it
// may interest. Plain TypeScript: the limits, the rules and who is asked.

/** Promotions in the price of premium, per paid month; unused ones lapse. */
export const PROMOTIONS_PER_PERIOD = 3;
/** The most people one promotion reaches. */
export const PROMOTION_MAX_RECIPIENTS = 50;
/** The most promotions one person gets in any 7 days, whoever sends them. */
export const PROMOTIONS_PER_RECIPIENT = 4;
export const PROMOTION_RECIPIENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
/**
 * Below this the organizer learns only that there is someone: a small exact
 * number could say who lives nearby and what they like (visibility matrix).
 */
export const PROMOTION_MIN_SHOWN_COUNT = 5;

// #334, ADR-0043: once the month's are used, one more promotion of one event
// costs 29 Kč (in haléře), paid at the gateway like a topping (ADR-0038).
export const PAID_PROMOTION_PRICE = 2900;
export const PAID_PROMOTION_CURRENCY = 'CZK';
/**
 * Promotions paid for per paid month. Not a sales limit but the e-mail
 * capacity of the whole app (ADR-0018): about three full promotions a day.
 */
export const PAID_PROMOTIONS_PER_PERIOD = 3;
/**
 * A promotion is sold only when it reaches at least this many people: paying
 * for one or two invitations is not worth it.
 */
export const PAID_PROMOTION_MIN_RECIPIENTS = PROMOTION_MIN_SHOWN_COUNT;

export const PROMOTION_VIOLATIONS = [
  'ALREADY_PROMOTED',
  'EVENT_NOT_PUBLISHED',
  'EVENT_HIDDEN',
  'EVENT_NOT_PUBLIC',
  'EVENT_STARTED',
  'EVENT_FULL',
  'LIMIT_REACHED',
  'NO_RECIPIENTS',
] as const;
export type PromotionViolation = (typeof PROMOTION_VIOLATIONS)[number];

type PromotableEvent = Pick<
  Event,
  'status' | 'isHidden' | 'visibility' | 'startAt' | 'freeSpots'
>;

type EventViolation =
  | 'EVENT_NOT_PUBLISHED'
  | 'EVENT_HIDDEN'
  | 'EVENT_NOT_PUBLIC'
  | 'EVENT_STARTED'
  | 'EVENT_FULL';

// What the event itself must be for any promotion, included or paid for.
const eventViolations = (
  event: PromotableEvent,
  now: Date,
): EventViolation[] => {
  const violations: EventViolation[] = [];
  if (event.status !== 'PUBLISHED') violations.push('EVENT_NOT_PUBLISHED');
  if (event.isHidden) violations.push('EVENT_HIDDEN');
  if (event.visibility !== 'PUBLIC') violations.push('EVENT_NOT_PUBLIC');
  if (event.startAt.getTime() <= now.getTime()) {
    violations.push('EVENT_STARTED');
  }
  if (event.freeSpots <= 0) violations.push('EVENT_FULL');
  return violations;
};

/**
 * Why the event cannot be promoted now. One promoted already says only that:
 * nothing else matters, it is never promoted again.
 */
export const promotionViolations = (
  event: PromotableEvent,
  facts: { isPromoted: boolean; remaining: number; recipientCount: number },
  now: Date,
): PromotionViolation[] => {
  if (facts.isPromoted) return ['ALREADY_PROMOTED'];
  const violations: PromotionViolation[] = eventViolations(event, now);
  if (facts.remaining <= 0) violations.push('LIMIT_REACHED');
  if (facts.recipientCount === 0) violations.push('NO_RECIPIENTS');
  return violations;
};

export const remainingPromotions = (used: number): number =>
  Math.max(0, PROMOTIONS_PER_PERIOD - used);

export const remainingPaidPromotions = (used: number): number =>
  Math.max(0, PAID_PROMOTIONS_PER_PERIOD - used);

export const PAID_PROMOTION_VIOLATIONS = [
  'ALREADY_PROMOTED',
  'EVENT_NOT_PUBLISHED',
  'EVENT_HIDDEN',
  'EVENT_NOT_PUBLIC',
  'EVENT_STARTED',
  'EVENT_FULL',
  // A promotion premium includes is left: that one is used, none is sold.
  'INCLUDED_PROMOTION_LEFT',
  'PAID_LIMIT_REACHED',
  'NO_RECIPIENTS',
  'TOO_FEW_RECIPIENTS',
] as const;
export type PaidPromotionViolation = (typeof PAID_PROMOTION_VIOLATIONS)[number];

/**
 * #334, ADR-0043: why one more promotion of the event cannot be sold now. The
 * same event rules as a promotion premium includes; sold only once those are
 * used, while paid ones are left, and to reach at least a few people.
 */
export const paidPromotionViolations = (
  event: PromotableEvent,
  facts: {
    isPromoted: boolean;
    remaining: number;
    paidRemaining: number;
    recipientCount: number;
  },
  now: Date,
): PaidPromotionViolation[] => {
  if (facts.isPromoted) return ['ALREADY_PROMOTED'];
  const violations: PaidPromotionViolation[] = eventViolations(event, now);
  if (facts.remaining > 0) violations.push('INCLUDED_PROMOTION_LEFT');
  if (facts.paidRemaining <= 0) violations.push('PAID_LIMIT_REACHED');
  if (facts.recipientCount === 0) violations.push('NO_RECIPIENTS');
  else if (facts.recipientCount < PAID_PROMOTION_MIN_RECIPIENTS) {
    violations.push('TOO_FEW_RECIPIENTS');
  }
  return violations;
};

/** Where the people asked live: near a point, in a city, or anywhere. */
export type PromotionArea =
  | { kind: 'ANYWHERE' }
  | { kind: 'AROUND'; point: GeoPoint }
  | { kind: 'CITY'; city: string }
  | { kind: 'NOWHERE' };

/**
 * An online event is for anyone. A place is compared with how far a person
 * travels; a hidden address from the middle of its grid cell only (ADR-0033),
 * so being asked says no more of it than the map does. An address without a
 * position is compared by its city.
 */
export const promotionAreaOf = (
  event: Pick<Event, 'venueType' | 'isAddressPublic' | 'location'>,
): PromotionArea => {
  if (event.venueType === 'ONLINE') return { kind: 'ANYWHERE' };
  if (!event.location) return { kind: 'NOWHERE' };
  const { latitude, longitude, city } = event.location;
  if (latitude === null || longitude === null) return { kind: 'CITY', city };
  if (event.isAddressPublic) {
    return { kind: 'AROUND', point: { latitude, longitude } };
  }
  const area = approximatePosition(latitude, longitude);
  return {
    kind: 'AROUND',
    point: { latitude: area.latitude, longitude: area.longitude },
  };
};

/** Who a promotion may reach; the repository reads it as conditions. */
export type PromotionAudience = {
  eventId: string;
  activityId: string;
  area: PromotionArea;
  // The organizers, and everyone a block stands between them and an organizer.
  excludedUserIds: string[];
};

/** How many people, as the organizer may know it. */
export type ShownRecipientCount =
  | { size: 'NONE'; count: null }
  | { size: 'FEW'; count: null }
  | { size: 'COUNTED'; count: number };

export const shownRecipientCount = (count: number): ShownRecipientCount =>
  count === 0
    ? { size: 'NONE', count: null }
    : count < PROMOTION_MIN_SHOWN_COUNT
      ? { size: 'FEW', count: null }
      : { size: 'COUNTED', count };

/** The organizer's own view of promoting one event. */
export type EventPromotionState = {
  promotedAt: Date | null;
  // Whom it reached once promoted, whom it would reach now before that.
  recipients: ShownRecipientCount;
  violations: PromotionViolation[];
  limit: number;
  remaining: number;
  // The end of the paid month; the next one brings the full limit again.
  periodEndsAt: Date;
  // #334, ADR-0043: one more promotion for a price, once the month's are used.
  paid: PaidPromotionOffer;
};

/** #334: what one more promotion costs, and whether it can be bought now. */
export type PaidPromotionOffer = {
  price: { amount: number; currency: string };
  limit: number;
  remaining: number;
  violations: PaidPromotionViolation[];
};

/** A promotion the organizer used: which event and how many it reached. */
export type UsedPromotion = {
  eventId: string;
  eventTitle: string;
  promotedAt: Date;
  recipients: ShownRecipientCount;
  // #334: paid for over the monthly limit rather than one premium includes.
  isPaid: boolean;
};

/** The organizer's own promotions of the paid month, for the premium page. */
export type PromotionUsage = {
  limit: number;
  remaining: number;
  // #334: the promotions paid for over the limit that are left this month.
  paidRemaining: number;
  periodEndsAt: Date;
  // The newest first.
  promotions: UsedPromotion[];
};

// #334, ADR-0043: how a payment for a promotion ended: as the gateway decided
// (SUCCEEDED means promoted), or REFUNDED when it was paid but the event could
// no longer be promoted, so the money is returned.
export type PromotionCheckoutOutcome =
  'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

// The states of a payment (ADR-0032) a payment for a promotion goes through.
export type PromotionPaymentStatus =
  | 'PENDING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export type PromotionPayment = {
  id: string;
  // Null once the payer deleted their account (#307, ADR-0036).
  userId: string | null;
  // Null once the event is gone with its organizer's account.
  eventId: string | null;
  status: PromotionPaymentStatus;
  amount: number;
  currency: string;
};

/** What a payment already decided says, for the same result brought again. */
export const outcomeOfPromotionPayment = (
  status: PromotionPaymentStatus,
): PromotionCheckoutOutcome | null => {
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
