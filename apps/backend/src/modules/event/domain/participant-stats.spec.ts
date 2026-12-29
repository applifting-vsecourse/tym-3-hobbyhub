import { ExternalGroup, Gender } from '@/modules/event/domain/event';
import {
  ageAt,
  computeParticipantStats,
  StatsParticipant,
  statsViewOf,
} from './participant-stats';

const person = (
  birthYear: number | null,
  gender: Gender | null,
): StatsParticipant => ({ birthYear, gender });
const group = (count: number, gender: Gender, age: number): ExternalGroup => ({
  count,
  gender,
  age,
});
const EVENT_START = new Date('2026-10-22T17:00:00Z');

describe('ageAt', () => {
  it('is the year of the event minus the year of birth, birthday or not', () => {
    // Born in October or in December 1990: only the year is known, so both
    // count as 36 at an event on 22 October 2026.
    expect(ageAt(1990, EVENT_START)).toBe(36);
  });

  it('uses the Prague year, even when UTC is still in the year before', () => {
    // 00:30 on 1 January in Prague is 23:30 on 31 December in UTC.
    const start = new Date('2026-12-31T23:30:00Z');
    expect(ageAt(1990, start)).toBe(37);
  });
});

describe('computeParticipantStats', () => {
  it('stays hidden below three participants', () => {
    const stats = computeParticipantStats(
      [person(1990, 'MALE'), person(1991, 'FEMALE')],
      [],
      EVENT_START,
      4,
    );

    expect(stats).toBeNull();
  });

  it('gives the median age, the gender split and the coverage', () => {
    const stats = computeParticipantStats(
      [person(1996, 'MALE'), person(1986, 'FEMALE'), person(1976, 'MALE')],
      [],
      EVENT_START,
      5,
    );

    expect(stats).toEqual({
      included: 3,
      total: 5,
      medianAge: 40,
      medianAgeIncluded: 3,
      gender: { male: 2, female: 1, unknown: 2 },
    });
  });

  it('counts people taken along from outside the app as unknown gender', () => {
    const stats = computeParticipantStats(
      [
        person(1990, 'MALE'),
        person(1985, 'MALE'),
        person(1980, 'MALE'),
        person(1995, 'MALE'),
        person(1988, 'MALE'),
      ],
      [],
      EVENT_START,
      7,
    );

    expect(stats?.gender).toEqual({ male: 5, female: 0, unknown: 2 });
  });

  it('rounds the median of an even number of ages', () => {
    const stats = computeParticipantStats(
      [
        person(2000, 'MALE'),
        person(1996, 'MALE'),
        person(1990, 'MALE'),
        person(1985, 'MALE'),
      ],
      [],
      EVENT_START,
      4,
    );

    expect(stats?.medianAge).toBe(33);
  });

  it('counts only people who gave both a birth year and a gender', () => {
    const stats = computeParticipantStats(
      [
        person(1990, null),
        person(1991, 'FEMALE'),
        person(null, 'MALE'),
        person(1985, 'MALE'),
      ],
      [],
      EVENT_START,
      4,
    );

    expect(stats).toBeNull();
  });

  it('shows age and gender together, resting on the same people', () => {
    const stats = computeParticipantStats(
      [
        person(1990, 'MALE'),
        person(1991, 'FEMALE'),
        person(null, 'MALE'),
        person(1985, 'MALE'),
      ],
      [],
      EVENT_START,
      6,
    );

    expect(stats).toMatchObject({
      included: 3,
      total: 6,
      gender: { male: 2, female: 1, unknown: 3 },
    });
    expect(stats?.medianAge).toBe(36);
  });

  describe('people outside the app (ADR-0039)', () => {
    it('counts every person of a group, before anyone joined from the app', () => {
      const stats = computeParticipantStats(
        [],
        [group(3, 'MALE', 25), group(2, 'FEMALE', 30)],
        EVENT_START,
        5,
      );

      expect(stats).toEqual({
        included: 5,
        total: 5,
        medianAge: 25,
        medianAgeIncluded: 5,
        gender: { male: 3, female: 2, unknown: 0 },
      });
    });

    it('leaves the seats outside the groups unknown', () => {
      const stats = computeParticipantStats(
        [],
        [group(3, 'FEMALE', 40)],
        EVENT_START,
        6,
      );

      expect(stats).toMatchObject({
        included: 3,
        total: 6,
        gender: { male: 0, female: 3, unknown: 3 },
      });
    });

    it('stays hidden below three people with a known age and gender', () => {
      expect(
        computeParticipantStats([], [group(2, 'MALE', 25)], EVENT_START, 4),
      ).toBeNull();
    });

    it('leaves out one or two registered people, so the groups cannot be taken away from them', () => {
      const stats = computeParticipantStats(
        [person(1960, 'FEMALE'), person(1961, 'FEMALE')],
        [group(3, 'MALE', 25)],
        EVENT_START,
        5,
      );

      expect(stats).toEqual({
        included: 3,
        total: 5,
        medianAge: 25,
        medianAgeIncluded: 3,
        gender: { male: 3, female: 0, unknown: 2 },
      });
    });

    it('does not let a group make up the three registered people', () => {
      // Two registered people and a group of five: still only the group.
      const stats = computeParticipantStats(
        [person(1990, 'FEMALE'), person(1990, 'FEMALE'), person(null, 'MALE')],
        [group(5, 'MALE', 30)],
        EVENT_START,
        8,
      );

      expect(stats?.included).toBe(5);
      expect(stats?.gender).toEqual({ male: 5, female: 0, unknown: 3 });
    });

    it('adds three registered people to the gender split, but takes the median of them alone', () => {
      const stats = computeParticipantStats(
        [person(1996, 'FEMALE'), person(1986, 'FEMALE'), person(1976, 'MALE')],
        [group(2, 'MALE', 20)],
        EVENT_START,
        6,
      );

      // Registered ages 30, 40, 50; the group's 20s stay out of the median.
      expect(stats).toEqual({
        included: 5,
        total: 6,
        medianAge: 40,
        medianAgeIncluded: 3,
        gender: { male: 3, female: 2, unknown: 1 },
      });
    });

    // The organizer picks the groups. Were they in the median
    // with the registered people, two groups would read every age:
    // 2× 99 gives the oldest, 2× 18 the youngest, 1× 99 + 1× 18 the middle.
    it('does not let the groups move the median onto a registered person', () => {
      const registered = [
        person(2006, 'MALE'),
        person(1996, 'FEMALE'),
        person(1986, 'MALE'),
      ];
      const medianWith = (groups: ExternalGroup[]): number | null | undefined =>
        computeParticipantStats(registered, groups, EVENT_START, 8)?.medianAge;

      const withoutGroups = medianWith([]);
      expect(withoutGroups).toBe(30);
      for (const groups of [
        [group(2, 'MALE', 99)],
        [group(2, 'MALE', 18)],
        [group(1, 'MALE', 99), group(1, 'FEMALE', 18)],
        [group(5, 'FEMALE', 18)],
      ]) {
        expect(medianWith(groups)).toBe(withoutGroups);
      }
    });

    it('takes the median of the groups alone below three registered people', () => {
      const stats = computeParticipantStats(
        [person(1960, 'MALE'), person(1960, 'MALE')],
        [group(3, 'FEMALE', 30)],
        EVENT_START,
        5,
      );

      expect(stats).toMatchObject({ medianAge: 30, medianAgeIncluded: 3 });
    });

    it('never gives fewer than zero unknown seats', () => {
      const stats = computeParticipantStats(
        [],
        [group(4, 'MALE', 25)],
        EVENT_START,
        3,
      );

      expect(stats?.gender?.unknown).toBe(0);
    });
  });
});

// ADR-0055
describe('statsViewOf', () => {
  const stats = { medianAge: 33 } as unknown as Parameters<
    typeof statsViewOf
  >[0];

  it.each([
    ['premium', { seesNames: false, isPremium: true }, stats, 'VISIBLE'],
    ['no premium', { seesNames: false, isPremium: false }, null, 'LOCKED'],
    ['names', { seesNames: true, isPremium: false }, null, 'NOT_OFFERED'],
    ['both', { seesNames: true, isPremium: true }, null, 'NOT_OFFERED'],
  ])('for a viewer with %s', (_name, viewer, shown, statsAccess) => {
    expect(statsViewOf(stats, viewer)).toEqual({ stats: shown, statsAccess });
  });

  it('has nothing to offer while too few people are known', () => {
    expect(statsViewOf(null, { seesNames: false, isPremium: false })).toEqual({
      stats: null,
      statsAccess: 'NOT_OFFERED',
    });
    expect(statsViewOf(null, { seesNames: false, isPremium: true })).toEqual({
      stats: null,
      statsAccess: 'VISIBLE',
    });
  });
});
