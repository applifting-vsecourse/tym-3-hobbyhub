/**
 * The gold covers of a profile, for HobbyHub Premium only, are told by the
 * start of their id. The pictures live in the frontend; the server knows no
 * list of them, only who may wear one.
 */
export const PREMIUM_COVER_PREFIX = 'premium-';

export const isPremiumCover = (cover: string | null): cover is string =>
  cover?.startsWith(PREMIUM_COVER_PREFIX) ?? false;

/**
 * What a profile shows: once premium ends, a gold cover gives way to the
 * default one. It stays stored and comes back by itself with the renewal.
 */
export const shownCover = (
  cover: string | null,
  isPremium: boolean,
): string | null => (isPremiumCover(cover) && !isPremium ? null : cover);
