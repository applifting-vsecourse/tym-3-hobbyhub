import {
  isPromotedAt,
  promotionAllowanceOf,
  PROMOTIONS_PER_MONTH,
  promotionViolations,
} from './event-promotion';

const NOW = new Date('2030-01-15T12:00:00Z');
const MONTH = {
  start: new Date('2030-01-10T00:00:00Z'),
  end: new Date('2030-02-10T00:00:00Z'),
};

describe('promotionAllowanceOf', () => {
  it('counts what is left of the month', () => {
    expect(promotionAllowanceOf(MONTH, 1)).toEqual({
      limit: PROMOTIONS_PER_MONTH,
      used: 1,
      remaining: 2,
      renewsAt: MONTH.end,
    });
  });

  it('never goes below zero', () => {
    expect(promotionAllowanceOf(MONTH, 5)?.remaining).toBe(0);
  });

  it('is null without premium', () => {
    expect(promotionAllowanceOf(null, 0)).toBeNull();
  });
});

describe('promotionViolations', () => {
  const event = {
    status: 'PUBLISHED' as const,
    visibility: 'PUBLIC' as const,
    isHidden: false,
    startAt: new Date('2030-01-20T18:00:00Z'),
    isPromoted: false,
  };
  const allowance = promotionAllowanceOf(MONTH, 0);

  it('lets an upcoming public event be topped', () => {
    expect(promotionViolations(event, allowance, NOW)).toEqual([]);
  });

  it.each([
    ['a cancelled event', { status: 'CANCELLED' as const }],
    ['a draft', { status: 'DRAFT' as const }],
    ['a group-only event', { visibility: 'GROUP_ONLY' as const }],
    ['a hidden event', { isHidden: true }],
    ['an event that started', { startAt: NOW }],
  ])('refuses %s', (_, change) => {
    expect(
      promotionViolations({ ...event, ...change }, allowance, NOW),
    ).toEqual(['EVENT_NOT_PROMOTABLE']);
  });

  it('refuses without premium, or with every promotion spent', () => {
    expect(promotionViolations(event, null, NOW)).toEqual(['NOT_PREMIUM']);
    expect(
      promotionViolations(
        event,
        promotionAllowanceOf(MONTH, PROMOTIONS_PER_MONTH),
        NOW,
      ),
    ).toEqual(['NO_PROMOTION_LEFT']);
  });

  it('refuses an event topped already, whatever else holds', () => {
    expect(
      promotionViolations({ ...event, isPromoted: true }, null, NOW),
    ).toEqual(['ALREADY_PROMOTED']);
  });
});

describe('isPromotedAt', () => {
  const startAt = new Date('2030-01-20T18:00:00Z');

  it('puts the event first until it starts', () => {
    expect(isPromotedAt({ startAt, promotedAt: NOW }, NOW)).toBe(true);
    expect(isPromotedAt({ startAt, promotedAt: NOW }, startAt)).toBe(false);
  });

  it('is false for an event never topped', () => {
    expect(isPromotedAt({ startAt, promotedAt: null }, NOW)).toBe(false);
  });
});
