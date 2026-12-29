// Who hears about a freed seat first: people with premium get a head start
// over the others watching the same event.

const MINUTE_MS = 60 * 1000;

/** How long before the others someone with premium hears about a freed seat. */
export const FREE_SPOT_HEAD_START_MS = 15 * MINUTE_MS;

/**
 * How close to the start nobody waits any more: a seat that frees up this late
 * must be filled, and whoever watches needs the time to get there.
 */
export const FREE_SPOT_ALL_AT_ONCE_MS = 120 * MINUTE_MS;

/** A notice waiting for the end of the head start. */
export type WaitingFreeSpotNotice = {
  eventId: string;
  /** Those who heard already and whoever freed the seat: not told again. */
  skippedUserIds: string[];
};

/**
 * Splits the watchers into those who hear now and those who wait. Everyone
 * hears now when the start is near, and when nobody watching has premium:
 * a head start of nobody would only hold the news back.
 */
export const freeSpotAudience = ({
  watcherIds,
  premiumIds,
  startAt,
  now,
}: {
  watcherIds: readonly string[];
  premiumIds: ReadonlySet<string>;
  startAt: Date;
  now: Date;
}): { first: string[]; later: string[]; laterAt: Date } => {
  const laterAt = new Date(now.getTime() + FREE_SPOT_HEAD_START_MS);
  const first = watcherIds.filter((id) => premiumIds.has(id));
  const isNear = startAt.getTime() - now.getTime() <= FREE_SPOT_ALL_AT_ONCE_MS;
  if (isNear || first.length === 0) {
    return { first: [...watcherIds], later: [], laterAt };
  }
  return {
    first,
    later: watcherIds.filter((id) => !premiumIds.has(id)),
    laterAt,
  };
};
