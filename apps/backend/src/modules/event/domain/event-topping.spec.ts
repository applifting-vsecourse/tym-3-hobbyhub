import {
  isPaidToppingApplicable,
  isToppedAt,
  paidToppingViolations,
  toppingAllowanceOf,
  TOPPINGS_PER_MONTH,
  toppingViolations,
} from './event-topping';

const NOW = new Date('2030-01-15T12:00:00Z');
const MONTH = {
  start: new Date('2030-01-10T00:00:00Z'),
  end: new Date('2030-02-10T00:00:00Z'),
};

describe('toppingAllowanceOf', () => {
  it('counts what is left of the month', () => {
    expect(toppingAllowanceOf(MONTH, 1)).toEqual({
      limit: TOPPINGS_PER_MONTH,
      used: 1,
      remaining: 2,
      renewsAt: MONTH.end,
    });
  });

  it('never goes below zero', () => {
    expect(toppingAllowanceOf(MONTH, 5)?.remaining).toBe(0);
  });

  it('is null without premium', () => {
    expect(toppingAllowanceOf(null, 0)).toBeNull();
  });
});

describe('toppingViolations', () => {
  const event = {
    status: 'PUBLISHED' as const,
    visibility: 'PUBLIC' as const,
    isHidden: false,
    startAt: new Date('2030-01-20T18:00:00Z'),
    isTopped: false,
  };
  const allowance = toppingAllowanceOf(MONTH, 0);

  it('lets an upcoming public event be topped', () => {
    expect(toppingViolations(event, allowance, NOW)).toEqual([]);
  });

  it.each([
    ['a cancelled event', { status: 'CANCELLED' as const }],
    ['a draft', { status: 'DRAFT' as const }],
    ['a group-only event', { visibility: 'GROUP_ONLY' as const }],
    ['a hidden event', { isHidden: true }],
    ['an event that started', { startAt: NOW }],
  ])('refuses %s', (_, change) => {
    expect(toppingViolations({ ...event, ...change }, allowance, NOW)).toEqual([
      'EVENT_NOT_TOPPABLE',
    ]);
  });

  it('refuses without premium, or with every topping spent', () => {
    expect(toppingViolations(event, null, NOW)).toEqual(['NOT_PREMIUM']);
    expect(
      toppingViolations(
        event,
        toppingAllowanceOf(MONTH, TOPPINGS_PER_MONTH),
        NOW,
      ),
    ).toEqual(['NO_TOPPING_LEFT']);
  });

  it('refuses an event topped already, whatever else holds', () => {
    expect(toppingViolations({ ...event, isTopped: true }, null, NOW)).toEqual([
      'ALREADY_TOPPED',
    ]);
  });
});

describe('isToppedAt', () => {
  const startAt = new Date('2030-01-20T18:00:00Z');
  const topped = { status: 'PUBLISHED' as const, startAt, toppedAt: NOW };

  it('puts the event first until it starts', () => {
    expect(isToppedAt(topped, NOW)).toBe(true);
    expect(isToppedAt(topped, startAt)).toBe(false);
  });

  it('is false for an event never topped', () => {
    expect(isToppedAt({ ...topped, toppedAt: null }, NOW)).toBe(false);
  });

  // Review of #337: the topping stays spent, but the mark goes.
  it('is false once the event is cancelled', () => {
    expect(isToppedAt({ ...topped, status: 'CANCELLED' }, NOW)).toBe(false);
  });
});

// #299, ADR-0038: one more topping, paid for.
describe('paidToppingViolations', () => {
  const event = {
    status: 'PUBLISHED' as const,
    visibility: 'PUBLIC' as const,
    isHidden: false,
    startAt: new Date('2030-01-20T18:00:00Z'),
    isTopped: false,
  };
  const spent = toppingAllowanceOf(MONTH, TOPPINGS_PER_MONTH);

  it('sells one once the month is spent', () => {
    expect(paidToppingViolations(event, spent, NOW)).toEqual([]);
  });

  it('sells none while one of the month is left', () => {
    expect(
      paidToppingViolations(event, toppingAllowanceOf(MONTH, 2), NOW),
    ).toEqual(['INCLUDED_TOPPING_LEFT']);
  });

  it('sells none without premium', () => {
    expect(paidToppingViolations(event, null, NOW)).toEqual(['NOT_PREMIUM']);
  });

  it('holds to the rules of topping the event', () => {
    expect(
      paidToppingViolations({ ...event, isHidden: true }, spent, NOW),
    ).toEqual(['EVENT_NOT_TOPPABLE']);
    expect(
      paidToppingViolations({ ...event, isTopped: true }, spent, NOW),
    ).toEqual(['ALREADY_TOPPED']);
  });
});

describe('isPaidToppingApplicable', () => {
  const event = {
    status: 'PUBLISHED' as const,
    visibility: 'PUBLIC' as const,
    isHidden: false,
    startAt: new Date('2030-01-20T18:00:00Z'),
    isTopped: false,
  };

  const payer = { hasPremium: true, isAccountOpen: true };

  it('tops an upcoming public event of someone with premium', () => {
    expect(isPaidToppingApplicable(event, payer, NOW)).toBe(true);
  });

  it('does not once premium is over, the event topped or started', () => {
    expect(
      isPaidToppingApplicable(event, { ...payer, hasPremium: false }, NOW),
    ).toBe(false);
    expect(
      isPaidToppingApplicable({ ...event, isTopped: true }, payer, NOW),
    ).toBe(false);
    expect(isPaidToppingApplicable(event, payer, event.startAt)).toBe(false);
  });

  it('does not once the account is blocked or deleted', () => {
    expect(
      isPaidToppingApplicable(event, { ...payer, isAccountOpen: false }, NOW),
    ).toBe(false);
  });
});
