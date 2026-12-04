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

/**
 * Why the event cannot be promoted now. One promoted already says only that:
 * nothing else matters, it is never promoted again.
 */
export const promotionViolations = (
  event: Pick<
    Event,
    'status' | 'isHidden' | 'visibility' | 'startAt' | 'freeSpots'
  >,
  facts: { isPromoted: boolean; remaining: number; recipientCount: number },
  now: Date,
): PromotionViolation[] => {
  if (facts.isPromoted) return ['ALREADY_PROMOTED'];
  const violations: PromotionViolation[] = [];
  if (event.status !== 'PUBLISHED') violations.push('EVENT_NOT_PUBLISHED');
  if (event.isHidden) violations.push('EVENT_HIDDEN');
  if (event.visibility !== 'PUBLIC') violations.push('EVENT_NOT_PUBLIC');
  if (event.startAt.getTime() <= now.getTime()) {
    violations.push('EVENT_STARTED');
  }
  if (event.freeSpots <= 0) violations.push('EVENT_FULL');
  if (facts.remaining <= 0) violations.push('LIMIT_REACHED');
  if (facts.recipientCount === 0) violations.push('NO_RECIPIENTS');
  return violations;
};

export const remainingPromotions = (used: number): number =>
  Math.max(0, PROMOTIONS_PER_PERIOD - used);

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
};

/** A promotion the organizer used: which event and how many it reached. */
export type UsedPromotion = {
  eventId: string;
  eventTitle: string;
  promotedAt: Date;
  recipients: ShownRecipientCount;
};

/** The organizer's own promotions of the paid month, for the premium page. */
export type PromotionUsage = {
  limit: number;
  remaining: number;
  periodEndsAt: Date;
  // The newest first.
  promotions: UsedPromotion[];
};
