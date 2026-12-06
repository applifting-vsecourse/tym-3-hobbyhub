import {
  isToppedAt,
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
