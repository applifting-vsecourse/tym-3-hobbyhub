// ADR-0055: how many full events someone without premium may watch for a free
// seat. Only events that may still get them one count: ahead, not cancelled,
// and ones they can see. Whoever watches more keeps watching them all.
export const FREE_WATCHED_EVENTS_LIMIT = 1;

export type WatchLimitViolation = 'WATCH_LIMIT_REACHED';

/** Null: no limit, the person has premium. */
export const watchLimitOf = (isPremium: boolean): number | null =>
  isPremium ? null : FREE_WATCHED_EVENTS_LIMIT;

export const watchLimitViolations = (
  watchedCount: number,
  limit: number | null,
): WatchLimitViolation[] =>
  limit !== null && watchedCount >= limit ? ['WATCH_LIMIT_REACHED'] : [];

/** An event the person already watches, named beside the refusal. */
export type WatchedEvent = { id: string; title: string; startAt: Date };
