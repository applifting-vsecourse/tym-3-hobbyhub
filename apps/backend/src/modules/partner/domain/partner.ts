import { Activity } from '@/modules/activity/domain/activity';
import { Level } from '@/modules/level/domain/level';
import { Gender } from '@/shared/auth/registration/registration';

// ADR-0044: "Najdi parťáka". Plain TypeScript: the limits, the rules and
// what a card in the deck says about a person.

/** "Chci hrát spolu" a day without premium; premium has no limit. */
export const PARTNER_FREE_LIKES_PER_DAY = 3;
/** How long "Přeskočit" hides a person from the deck. */
export const PARTNER_PASS_HIDES_DAYS = 30;
export const PARTNER_PASS_HIDES_MS =
  PARTNER_PASS_HIDES_DAYS * 24 * 60 * 60 * 1000;
/** Cards per page of the deck; the next page comes once these are swiped. */
export const PARTNER_DECK_PAGE_SIZE = 10;
/** The day of the limit is the day in Prague, like every day of the app. */
export const PARTNER_TIME_ZONE = 'Europe/Prague';

export const PARTNER_SWIPE_DIRECTIONS = ['LIKE', 'PASS'] as const;
export type PartnerSwipeDirection = (typeof PARTNER_SWIPE_DIRECTIONS)[number];

// How far the person lives, never more exactly: the distance is a summary of
// two homes nobody else may see (visibility matrix).
export const PARTNER_DISTANCE_BANDS = [
  'UP_TO_5',
  'UP_TO_15',
  'UP_TO_30',
  'OVER_30',
] as const;
export type PartnerDistanceBand = (typeof PARTNER_DISTANCE_BANDS)[number];

// The upper bound of each band in km, in the order of the bands; past the
// last one, OVER_30.
export const PARTNER_DISTANCE_BAND_LIMITS_KM = [5, 15, 30] as const;

export const distanceBandOf = (km: number): PartnerDistanceBand => {
  const index = PARTNER_DISTANCE_BAND_LIMITS_KM.findIndex(
    (limit) => km <= limit,
  );
  return PARTNER_DISTANCE_BANDS[
    index === -1 ? PARTNER_DISTANCE_BAND_LIMITS_KM.length : index
  ];
};

export type PartnerViolation =
  // The searcher has used today's "Chci hrát spolu" without premium.
  | 'LIMIT_REACHED'
  // Showing one's gender needs a gender in the profile.
  | 'GENDER_MISSING'
  // Filtering by gender needs showing one's own.
  | 'GENDER_NOT_SHOWN';

/** Why this swipe may not be made now. A pass is always allowed. */
export const partnerSwipeViolations = (
  direction: PartnerSwipeDirection,
  facts: { isPremium: boolean; likesToday: number },
): PartnerViolation[] =>
  direction === 'LIKE' &&
  !facts.isPremium &&
  facts.likesToday >= PARTNER_FREE_LIKES_PER_DAY
    ? ['LIMIT_REACHED']
    : [];

export const partnerSettingsViolations = (
  settings: { showsGender: boolean },
  gender: Gender | null,
): PartnerViolation[] =>
  settings.showsGender && gender === null ? ['GENDER_MISSING'] : [];

export const partnerDeckViolations = (
  filter: { gender?: Gender },
  viewer: { showsGender: boolean },
): PartnerViolation[] =>
  filter.gender && !viewer.showsGender ? ['GENDER_NOT_SHOWN'] : [];

/** Whether the gender is shown: switched on and filled in. */
export const showsGenderOf = (user: {
  partnerShowsGender: boolean;
  gender: Gender | null;
}): boolean => user.partnerShowsGender && user.gender !== null;

/** What is left of today's "Chci hrát spolu"; null: no limit (premium). */
export const likesLeftOf = (
  isPremium: boolean,
  likesToday: number,
): number | null =>
  isPremium ? null : Math.max(0, PARTNER_FREE_LIKES_PER_DAY - likesToday);

// The offset of Prague from UTC at the instant, in minutes.
const pragueOffsetMinutesAt = (instant: Date): number => {
  const name =
    new Intl.DateTimeFormat('en-US', {
      timeZone: PARTNER_TIME_ZONE,
      timeZoneName: 'shortOffset',
    })
      .formatToParts(instant)
      .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name);
  if (!match) return 0;
  const sign = match[1] === '-' ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
};

/** The midnight in Prague that started the day of `now`. */
export const pragueDayStartOf = (now: Date): Date => {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', {
    timeZone: PARTNER_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(now)
    .split('-')
    .map(Number);
  const utcMidnight = Date.UTC(year, month - 1, day);
  // The offset of that midnight, found from a first guess: right on the days
  // the clocks change too, since they change at night, not at midnight.
  const guess =
    utcMidnight - pragueOffsetMinutesAt(new Date(utcMidnight)) * 60_000;
  return new Date(
    utcMidnight - pragueOffsetMinutesAt(new Date(guess)) * 60_000,
  );
};

/** The next midnight in Prague, when the daily limit starts again. */
export const nextPragueDayStartOf = (now: Date): Date =>
  pragueDayStartOf(
    new Date(pragueDayStartOf(now).getTime() + 26 * 60 * 60 * 1000),
  );

/** The owner's own switches of the feature. */
export type PartnerSettings = {
  isEnabled: boolean;
  showsGender: boolean;
  // Whether the profile has a gender to show at all.
  hasGender: boolean;
  // The deck needs a home: without one the app asks for it.
  hasHome: boolean;
};

/** Today's "Chci hrát spolu" of the searcher. */
export type PartnerAllowance = {
  // null: no limit, the searcher has premium.
  likesLeft: number | null;
  likesPerDay: number;
  // The next midnight in Prague.
  resetsAt: Date;
};

/** One person in the deck, as the searcher may see them. */
export type PartnerCard = {
  id: string;
  name: string;
  image: string | null;
  cover: string | null;
  bio: string | null;
  // The activities both have, with this person's level, by name.
  sharedActivities: { activity: Activity; level: Level | null }[];
  distance: PartnerDistanceBand;
  // The groups both are members of.
  sharedGroups: { id: string; name: string }[];
  // Only when they show it (ADR-0044).
  gender: Gender | null;
  // ADR-0041: the premium badge on the avatar.
  isPremium: boolean;
};

export type PartnerSwipeResult = 'PASSED' | 'LIKED' | 'MATCHED';
