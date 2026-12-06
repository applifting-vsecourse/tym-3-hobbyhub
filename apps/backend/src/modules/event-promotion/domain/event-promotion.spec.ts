import {
  outcomeOfPromotionPayment,
  paidPromotionViolations,
  promotionAreaOf,
  promotionViolations,
  remainingPromotions,
  shownRecipientCount,
} from './event-promotion';

const now = new Date('2030-01-01T12:00:00Z');

const anEvent = {
  status: 'PUBLISHED',
  isHidden: false,
  visibility: 'PUBLIC',
  startAt: new Date('2030-01-01T12:00:01Z'),
  freeSpots: 1,
} as const;
const facts = { isPromoted: false, remaining: 1, recipientCount: 1 };

describe('promotionViolations', () => {
  it('lets a public event with a free seat be promoted up to its start', () => {
    expect(promotionViolations(anEvent, facts, now)).toEqual([]);
  });

  it.each([
    ['a draft', { status: 'DRAFT' }, 'EVENT_NOT_PUBLISHED'],
    ['a cancelled event', { status: 'CANCELLED' }, 'EVENT_NOT_PUBLISHED'],
    ['a hidden event', { isHidden: true }, 'EVENT_HIDDEN'],
    ['a private event', { visibility: 'PRIVATE' }, 'EVENT_NOT_PUBLIC'],
    ['a group-only event', { visibility: 'GROUP_ONLY' }, 'EVENT_NOT_PUBLIC'],
    ['an event that has started', { startAt: now }, 'EVENT_STARTED'],
    ['a full event', { freeSpots: 0 }, 'EVENT_FULL'],
  ] as const)('refuses %s', (_, override, violation) => {
    expect(
      promotionViolations({ ...anEvent, ...override }, facts, now),
    ).toEqual([violation]);
  });

  it('refuses when no promotion is left, or nobody to reach', () => {
    expect(
      promotionViolations(
        anEvent,
        { ...facts, remaining: 0, recipientCount: 0 },
        now,
      ),
    ).toEqual(['LIMIT_REACHED', 'NO_RECIPIENTS']);
  });

  it('says only that it was promoted already, whatever else holds', () => {
    expect(
      promotionViolations(
        { ...anEvent, freeSpots: 0 },
        { isPromoted: true, remaining: 0, recipientCount: 9 },
        now,
      ),
    ).toEqual(['ALREADY_PROMOTED']);
  });
});

it('remainingPromotions never goes below zero', () => {
  expect([0, 2, 3, 5].map(remainingPromotions)).toEqual([3, 1, 0, 0]);
});

// Visibility matrix: a small exact number could say who lives nearby.
it.each([
  [0, { size: 'NONE', count: null }],
  [1, { size: 'FEW', count: null }],
  [4, { size: 'FEW', count: null }],
  [5, { size: 'COUNTED', count: 5 }],
])('shownRecipientCount(%i)', (count, shown) => {
  expect(shownRecipientCount(count)).toEqual(shown);
});

// #334, ADR-0038: one more promotion for a price once the month's are used.
describe('paidPromotionViolations', () => {
  const paidFacts = {
    isPromoted: false,
    remaining: 0,
    paidRemaining: 1,
    recipientCount: 5,
  };

  it('sells one once the month is used up and five people are reached', () => {
    expect(paidPromotionViolations(anEvent, paidFacts, now)).toEqual([]);
  });

  it('sells none while a promotion premium includes is left', () => {
    expect(
      paidPromotionViolations(anEvent, { ...paidFacts, remaining: 1 }, now),
    ).toEqual(['INCLUDED_PROMOTION_LEFT']);
  });

  it('sells none once the paid ones of the month are used', () => {
    expect(
      paidPromotionViolations(anEvent, { ...paidFacts, paidRemaining: 0 }, now),
    ).toEqual(['PAID_LIMIT_REACHED']);
  });

  it.each([
    [0, 'NO_RECIPIENTS'],
    [4, 'TOO_FEW_RECIPIENTS'],
  ])('sells none that reaches %i people', (recipientCount, violation) => {
    expect(
      paidPromotionViolations(anEvent, { ...paidFacts, recipientCount }, now),
    ).toEqual([violation]);
  });

  it('keeps the rules of the event itself', () => {
    expect(
      paidPromotionViolations({ ...anEvent, freeSpots: 0 }, paidFacts, now),
    ).toEqual(['EVENT_FULL']);
  });

  it('says only that once the event was promoted', () => {
    expect(
      paidPromotionViolations(
        anEvent,
        { ...paidFacts, isPromoted: true, recipientCount: 0 },
        now,
      ),
    ).toEqual(['ALREADY_PROMOTED']);
  });
});

describe('outcomeOfPromotionPayment', () => {
  it.each([
    ['SUCCEEDED', 'SUCCEEDED'],
    ['FAILED', 'FAILED'],
    ['CANCELLED', 'CANCELLED'],
    ['REFUND_PENDING', 'REFUNDED'],
    ['REFUNDED', 'REFUNDED'],
    ['PENDING', null],
  ] as const)('says %s was %s', (status, outcome) => {
    expect(outcomeOfPromotionPayment(status)).toBe(outcome);
  });
});

describe('promotionAreaOf', () => {
  const location = {
    street: 'Ulice 1',
    city: 'Praha',
    postalCode: '11000',
    country: 'Česko',
    placeName: null,
    latitude: 50.08751,
    longitude: 14.42123,
  };

  it('asks anyone for an online event', () => {
    expect(
      promotionAreaOf({
        venueType: 'ONLINE',
        isAddressPublic: false,
        location: null,
      }),
    ).toEqual({ kind: 'ANYWHERE' });
  });

  it('measures from a public address', () => {
    expect(
      promotionAreaOf({ venueType: 'PLACE', isAddressPublic: true, location }),
    ).toEqual({
      kind: 'AROUND',
      point: { latitude: 50.08751, longitude: 14.42123 },
    });
  });

  // ADR-0033: being invited must not say more of the place than the map does.
  it('measures from the middle of the grid cell for a hidden address', () => {
    expect(
      promotionAreaOf({ venueType: 'PLACE', isAddressPublic: false, location }),
    ).toEqual({
      kind: 'AROUND',
      point: { latitude: 50.085, longitude: 14.414063 },
    });
  });

  it('goes by the city without a position, and nowhere without an address', () => {
    expect(
      promotionAreaOf({
        venueType: 'PLACE',
        isAddressPublic: true,
        location: { ...location, latitude: null, longitude: null },
      }),
    ).toEqual({ kind: 'CITY', city: 'Praha' });
    expect(
      promotionAreaOf({
        venueType: 'PLACE',
        isAddressPublic: true,
        location: null,
      }),
    ).toEqual({ kind: 'NOWHERE' });
  });
});
