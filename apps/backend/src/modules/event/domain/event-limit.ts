// ADR-0055: how many events someone without premium may have on at once: the
// published ones they are the main organizer of that are not over yet, private
// and group-only ones too. Only adding is limited. Whoever is over it, e.g.
// after their premium ended, keeps and manages everything they have.
export const FREE_EVENTS_LIMIT = 3;

export type EventLimitViolation = 'EVENT_LIMIT_REACHED';

/** Null: no limit, the person has premium. */
export const eventLimitOf = (isPremium: boolean): number | null =>
  isPremium ? null : FREE_EVENTS_LIMIT;

export const eventLimitViolations = (
  currentCount: number,
  limit: number | null,
): EventLimitViolation[] =>
  limit !== null && currentCount >= limit ? ['EVENT_LIMIT_REACHED'] : [];

/** An event the person already has on, named beside the refusal. */
export type EventOn = { id: string; title: string; startAt: Date };
