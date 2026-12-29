// ADR-0054: how many groups someone without premium may own. Only founding one
// is limited: taking over a group from its owner is not, or a group could be
// left without anyone to run it, and whoever owns more keeps them all.
export const FREE_OWNED_GROUPS_LIMIT = 1;

export type GroupLimitViolation = 'GROUP_LIMIT_REACHED';

/** Null: no limit, the person has premium. */
export const groupLimitOf = (isPremium: boolean): number | null =>
  isPremium ? null : FREE_OWNED_GROUPS_LIMIT;

export const groupLimitViolations = (
  ownedCount: number,
  limit: number | null,
): GroupLimitViolation[] =>
  limit !== null && ownedCount >= limit ? ['GROUP_LIMIT_REACHED'] : [];

/** A group the person already owns, named beside the refusal. */
export type OwnedGroup = { id: string; name: string };
