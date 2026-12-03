import type { Event } from './event';

// #298, ADR-0034: topping an event ("topování"). The main organizer with
// premium spends one of the promotions of their paid month on an event; until
// the event starts it comes first in the lists that sort by time and in "Top
// akce", and it says "Propagováno" wherever it is shown. A promotion is spent
// once given: a cancelled or hidden event, or premium running out, does not
// hand it back nor end it.

// How many promotions one paid month of premium gives.
export const PROMOTIONS_PER_MONTH = 3;

// The promotions of the organizer's current paid month; null without premium.
export type PromotionAllowance = {
  limit: number;
  used: number;
  remaining: number;
  // When the month ends and `used` starts again from zero.
  renewsAt: Date;
};

export const promotionAllowanceOf = (
  month: { start: Date; end: Date } | null,
  used: number,
): PromotionAllowance | null =>
  month === null
    ? null
    : {
        limit: PROMOTIONS_PER_MONTH,
        used,
        remaining: Math.max(0, PROMOTIONS_PER_MONTH - used),
        renewsAt: month.end,
      };

export type PromotionViolation =
  | 'NOT_PREMIUM'
  | 'NO_PROMOTION_LEFT'
  | 'ALREADY_PROMOTED'
  | 'EVENT_NOT_PROMOTABLE';

// Only an event the public list can show may be topped: published, public,
// not hidden by an administrator, and not started yet (the promotion lasts
// until the start). A full event may: it still fills its waitlist.
export const isPromotable = (
  event: Pick<Event, 'status' | 'visibility' | 'isHidden' | 'startAt'>,
  now: Date,
): boolean =>
  event.status === 'PUBLISHED' &&
  event.visibility === 'PUBLIC' &&
  !event.isHidden &&
  event.startAt.getTime() > now.getTime();

export const promotionViolations = (
  event: Pick<Event, 'status' | 'visibility' | 'isHidden' | 'startAt'> & {
    isPromoted: boolean;
  },
  allowance: PromotionAllowance | null,
  now: Date,
): PromotionViolation[] => {
  if (event.isPromoted) return ['ALREADY_PROMOTED'];
  const violations: PromotionViolation[] = [];
  if (!isPromotable(event, now)) violations.push('EVENT_NOT_PROMOTABLE');
  if (allowance === null) violations.push('NOT_PREMIUM');
  else if (allowance.remaining <= 0) violations.push('NO_PROMOTION_LEFT');
  return violations;
};

// Whether a promotion still puts the event first: until the event starts.
export const isPromotedAt = (
  event: { startAt: Date; promotedAt: Date | null },
  now: Date,
): boolean =>
  event.promotedAt !== null && event.startAt.getTime() > now.getTime();
