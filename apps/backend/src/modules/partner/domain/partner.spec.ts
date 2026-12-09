import {
  distanceBandOf,
  likesLeftOf,
  nextPragueDayStartOf,
  PARTNER_FREE_LIKES_PER_DAY,
  partnerDeckViolations,
  partnerSettingsViolations,
  partnerSwipeViolations,
  pragueDayStartOf,
  showsGenderOf,
} from './partner';

describe('distanceBandOf', () => {
  it.each([
    [0, 'UP_TO_5'],
    [5, 'UP_TO_5'],
    [5.1, 'UP_TO_15'],
    [15, 'UP_TO_15'],
    [29.9, 'UP_TO_30'],
    [30.5, 'OVER_30'],
    [100, 'OVER_30'],
  ])('%p km is %p', (km, band) => {
    expect(distanceBandOf(km)).toBe(band);
  });
});

describe('partnerSwipeViolations', () => {
  it('lets a person without premium like below the daily limit', () => {
    expect(
      partnerSwipeViolations('LIKE', {
        isPremium: false,
        likesToday: PARTNER_FREE_LIKES_PER_DAY - 1,
      }),
    ).toEqual([]);
  });

  it('stops the 21st like of a day without premium', () => {
    expect(
      partnerSwipeViolations('LIKE', {
        isPremium: false,
        likesToday: PARTNER_FREE_LIKES_PER_DAY,
      }),
    ).toEqual(['LIMIT_REACHED']);
  });

  it('has no limit with premium', () => {
    expect(
      partnerSwipeViolations('LIKE', { isPremium: true, likesToday: 500 }),
    ).toEqual([]);
  });

  it('always lets a person pass', () => {
    expect(
      partnerSwipeViolations('PASS', { isPremium: false, likesToday: 99 }),
    ).toEqual([]);
  });
});

describe('likesLeftOf', () => {
  it('counts down without premium and never below zero', () => {
    expect(likesLeftOf(false, 1)).toBe(PARTNER_FREE_LIKES_PER_DAY - 1);
    expect(likesLeftOf(false, PARTNER_FREE_LIKES_PER_DAY + 5)).toBe(0);
  });

  it('is unlimited with premium', () => {
    expect(likesLeftOf(true, 6)).toBeNull();
  });
});

describe('gender rules', () => {
  it('shows a gender only when switched on and filled in', () => {
    expect(showsGenderOf({ partnerShowsGender: true, gender: 'FEMALE' })).toBe(
      true,
    );
    expect(showsGenderOf({ partnerShowsGender: true, gender: null })).toBe(
      false,
    );
    expect(showsGenderOf({ partnerShowsGender: false, gender: 'MALE' })).toBe(
      false,
    );
  });

  it('refuses showing a gender the profile does not have', () => {
    expect(partnerSettingsViolations({ showsGender: true }, null)).toEqual([
      'GENDER_MISSING',
    ]);
    expect(partnerSettingsViolations({ showsGender: true }, 'MALE')).toEqual(
      [],
    );
    expect(partnerSettingsViolations({ showsGender: false }, null)).toEqual([]);
  });

  it('lets only someone who shows their gender filter by it', () => {
    expect(
      partnerDeckViolations({ gender: 'FEMALE' }, { showsGender: false }),
    ).toEqual(['GENDER_NOT_SHOWN']);
    expect(
      partnerDeckViolations({ gender: 'FEMALE' }, { showsGender: true }),
    ).toEqual([]);
    expect(partnerDeckViolations({}, { showsGender: false })).toEqual([]);
  });
});

describe('the day in Prague', () => {
  it('starts at midnight in winter (UTC+1)', () => {
    expect(pragueDayStartOf(new Date('2026-12-06T15:00:00Z'))).toEqual(
      new Date('2026-12-05T23:00:00Z'),
    );
  });

  it('starts at midnight in summer (UTC+2)', () => {
    expect(pragueDayStartOf(new Date('2026-07-01T10:00:00Z'))).toEqual(
      new Date('2026-06-30T22:00:00Z'),
    );
  });

  it('is already the next day just after midnight in Prague', () => {
    expect(pragueDayStartOf(new Date('2026-12-06T23:30:00Z'))).toEqual(
      new Date('2026-12-06T23:00:00Z'),
    );
  });

  it('ends at the next midnight, also when the clocks change', () => {
    expect(nextPragueDayStartOf(new Date('2026-12-06T15:00:00Z'))).toEqual(
      new Date('2026-12-06T23:00:00Z'),
    );
    // 29 March 2026: summer time starts, the day has 23 hours.
    expect(nextPragueDayStartOf(new Date('2026-03-29T12:00:00Z'))).toEqual(
      new Date('2026-03-29T22:00:00Z'),
    );
  });
});
