import { landingWeekOf, pragueDayOf } from './landing';

describe('landing', () => {
  it('reads the day in Prague, not in UTC', () => {
    // 23:30 UTC on 21 Nov is 00:30 on 22 Nov in Prague.
    expect(pragueDayOf(new Date('2026-11-21T23:30:00Z'))).toBe('2026-11-22');
  });

  describe('landingWeekOf', () => {
    it('gives today and the six days after it, over the end of a year', () => {
      expect(landingWeekOf(new Date('2026-12-28T15:00:00Z'))).toEqual([
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
        '2027-01-02',
        '2027-01-03',
      ]);
    });

    it('neither skips nor repeats a day when the clock changes', () => {
      // The clock goes back on 25 October 2026.
      expect(landingWeekOf(new Date('2026-10-23T22:30:00Z'))).toEqual([
        '2026-10-24',
        '2026-10-25',
        '2026-10-26',
        '2026-10-27',
        '2026-10-28',
        '2026-10-29',
        '2026-10-30',
      ]);
    });
  });
});
