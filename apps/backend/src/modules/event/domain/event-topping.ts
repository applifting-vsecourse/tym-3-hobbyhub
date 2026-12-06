import type { Event } from './event';

// #298, ADR-0037: topping an event ("topování"). The main organizer with
// premium spends one of the toppings of their paid month on an event; until
// the event starts it comes first in the lists that sort by time and in "Top
// akce", and it says "Propagováno" wherever it is shown. A topping is spent
// once given: a cancelled or hidden event, or premium running out, does not
// hand it back. Cancelling the event ends it (`isToppedAt`).

// How many toppings one paid month of premium gives.
export const TOPPINGS_PER_MONTH = 3;

// The toppings of the organizer's current paid month; null without premium.
export type ToppingAllowance = {
  limit: number;
  used: number;
  remaining: number;
  // When the month ends and `used` starts again from zero.
  renewsAt: Date;
};

export const toppingAllowanceOf = (
  month: { start: Date; end: Date } | null,
  used: number,
): ToppingAllowance | null =>
  month === null
    ? null
    : {
        limit: TOPPINGS_PER_MONTH,
        used,
        remaining: Math.max(0, TOPPINGS_PER_MONTH - used),
        renewsAt: month.end,
      };

export type ToppingViolation =
  'NOT_PREMIUM' | 'NO_TOPPING_LEFT' | 'ALREADY_TOPPED' | 'EVENT_NOT_TOPPABLE';

// Only an event the public list can show may be topped: published, public,
// not hidden by an administrator, and not started yet (the topping lasts
// until the start). A full event may: it still fills its waitlist.
export const isToppable = (
  event: Pick<Event, 'status' | 'visibility' | 'isHidden' | 'startAt'>,
  now: Date,
): boolean =>
  event.status === 'PUBLISHED' &&
  event.visibility === 'PUBLIC' &&
  !event.isHidden &&
  event.startAt.getTime() > now.getTime();

export const toppingViolations = (
  event: Pick<Event, 'status' | 'visibility' | 'isHidden' | 'startAt'> & {
    isTopped: boolean;
  },
  allowance: ToppingAllowance | null,
  now: Date,
): ToppingViolation[] => {
  if (event.isTopped) return ['ALREADY_TOPPED'];
  const violations: ToppingViolation[] = [];
  if (!isToppable(event, now)) violations.push('EVENT_NOT_TOPPABLE');
  if (allowance === null) violations.push('NOT_PREMIUM');
  else if (allowance.remaining <= 0) violations.push('NO_TOPPING_LEFT');
  return violations;
};

// Whether a topping still puts the event first and marks it: while the event
// is published and has not started. A cancelled event loses the mark, but the
// topping stays spent.
export const isToppedAt = (
  event: Pick<Event, 'status' | 'startAt'> & { toppedAt: Date | null },
  now: Date,
): boolean =>
  event.toppedAt !== null &&
  event.status === 'PUBLISHED' &&
  event.startAt.getTime() > now.getTime();
