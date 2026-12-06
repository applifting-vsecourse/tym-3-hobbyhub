import type { Event, EventListItem } from './event';

// #298, ADR-0037: topping an event ("topování"). The main organizer with
// premium spends one of the toppings of their paid month on an event; until
// the event starts it comes first in the lists that sort by time and in "Top
// akce", and it says "Propagováno" wherever it is shown. A topping is spent
// once given: a cancelled or hidden event, or premium running out, does not
// hand it back. Cancelling the event ends it (`isToppedAt`).

// How many toppings one paid month of premium gives.
export const TOPPINGS_PER_MONTH = 3;

// #299, ADR-0038: one more topping, once those of the month are spent, costs
// 29 Kč (in haléře), paid at the gateway for one event.
export const PAID_TOPPING_PRICE = 2900;
export const PAID_TOPPING_CURRENCY = 'CZK';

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
  | 'NOT_PREMIUM'
  | 'NO_TOPPING_LEFT'
  | 'ALREADY_TOPPED'
  | 'EVENT_NOT_TOPPABLE'
  // #299: a topping the month includes is left, so none is sold.
  | 'INCLUDED_TOPPING_LEFT';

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

/**
 * #299, ADR-0038: paying for a topping. The same event rules as topping with
 * one the month includes; sold only to premium, and only once the month's are
 * spent.
 */
export const paidToppingViolations = (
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
  else if (allowance.remaining > 0) violations.push('INCLUDED_TOPPING_LEFT');
  return violations;
};

/**
 * #299, ADR-0038: whether a topping paid for still tops the event once the
 * gateway says it is paid; if not, the money is returned. The month's
 * toppings no longer matter then: one that came free meanwhile stays unspent.
 * Both facts about the payer are read when the payment is decided: premium
 * may have run out, and the account may have been blocked, since paying began.
 */
export const isPaidToppingApplicable = (
  event: Pick<Event, 'status' | 'visibility' | 'isHidden' | 'startAt'> & {
    isTopped: boolean;
  },
  payer: { hasPremium: boolean; isAccountOpen: boolean },
  now: Date,
): boolean =>
  payer.isAccountOpen &&
  payer.hasPremium &&
  !event.isTopped &&
  isToppable(event, now);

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

// #299, ADR-0038: an event the person tops now, and whether the topping was
// paid for or one the month included.
export type ToppedEvent = EventListItem & { isPaidTopping: boolean };

// The states of a payment (ADR-0032) a payment for topping goes through.
export type ToppingPaymentStatus =
  | 'PENDING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export type ToppingPayment = {
  id: string;
  // Null once the payer deleted the account (#307, ADR-0036): the record of
  // a payment stays, nobody's.
  userId: string | null;
  // Null once the event is gone with its organizer's account.
  eventId: string | null;
  status: ToppingPaymentStatus;
  amount: number;
  currency: string;
};

// How the gateway decided a payment for topping.
export type ToppingPaymentDecision = {
  outcome: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  gatewayPaymentId: string | null;
};
