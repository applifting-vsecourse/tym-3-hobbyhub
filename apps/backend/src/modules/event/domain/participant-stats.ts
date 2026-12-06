import {
  ExternalGroup,
  Gender,
  MIN_STATS_PARTICIPANTS,
  ParticipantStats,
} from '@/modules/event/domain/event';
import { ageInYear, yearIn } from '@/shared/auth/registration/registration';

export type StatsParticipant = {
  birthYear: number | null;
  gender: Gender | null;
};

/**
 * Age at the event with the precision of a year: the year of the event (in
 * Prague, where it takes place, so an event at 00:30 on New Year's Day counts
 * in the new year) minus the year of birth. Only the year of birth is known
 * (#174, ADR-0016), so someone whose birthday comes later in that year counts
 * a year older than they are.
 */
export const ageAt = (birthYear: number, at: Date): number =>
  ageInYear(birthYear, yearIn(at));

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

/**
 * Median age and gender split of the people on an event (ADR-0039), or null
 * when fewer than the minimum of them have a known age and gender. Two kinds
 * count:
 *
 * - every person of the organizer's groups outside the app, with the group's
 *   age at the event;
 * - the registered participants with a year of birth and a gender, but only
 *   once there are at least the minimum of them. The organizer knows the
 *   groups, so with one or two registered people included they could take the
 *   groups away and read those people's age and gender, which nobody but the
 *   person may see (visibility matrix). Below that they count as unknown.
 *
 * The median rests on ages with the precision of a year (see `ageAt`). Both
 * figures appear together and rest on the same people: showing them on
 * different thresholds would let the change between two views single someone
 * out. Everyone else among the taken seats counts as unknown, so the split
 * adds up to the seats.
 */
export const computeParticipantStats = (
  participants: StatsParticipant[],
  externalGroups: readonly ExternalGroup[],
  eventStart: Date,
  total: number,
): ParticipantStats | null => {
  const registered = participants.flatMap(({ birthYear, gender }) =>
    birthYear !== null && gender
      ? [{ age: ageAt(birthYear, eventStart), gender }]
      : [],
  );
  const outside = externalGroups.flatMap(({ age, gender, count }) =>
    Array.from({ length: count }, () => ({ age, gender })),
  );
  const complete = [
    ...outside,
    ...(registered.length >= MIN_STATS_PARTICIPANTS ? registered : []),
  ];
  if (complete.length < MIN_STATS_PARTICIPANTS) return null;

  return {
    included: complete.length,
    total,
    medianAge: median(complete.map(({ age }) => age)),
    gender: {
      male: complete.filter(({ gender }) => gender === 'MALE').length,
      female: complete.filter(({ gender }) => gender === 'FEMALE').length,
      // Never below zero, even if the seats were lowered under the groups
      // by a write that skipped the rules.
      unknown: Math.max(total - complete.length, 0),
    },
  };
};
