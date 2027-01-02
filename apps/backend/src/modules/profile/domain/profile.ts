import { PersonEventPage } from '@/modules/event/domain/event';
import {
  FriendRelation,
  FriendVisibility,
} from '@/modules/friendship/domain/friendship';
import { Interest } from '@/modules/onboarding/domain/onboarding';
import { ShownUserRatingScores } from '@/modules/rating/domain/rating';
import { NicknameViolation } from '@/shared/auth/registration/nickname';
import {
  birthYearViolation,
  Gender,
  GENDERS,
} from '@/shared/auth/registration/registration';

export const PROFILE_BIO_MAX_LENGTH = 300;

// The photo is converted to WebP in the browser and stored as a data URL in
// `user.image`; the limit counts the picture itself, not its base64 text.
export const PROFILE_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const PROFILE_IMAGE_PREFIX = 'data:image/webp;base64,';

// A picture can also be one of the app's own illustrations, stored as
// "avatar:<name>"; a cover is the id of one of the app's covers. The server
// checks the shape only: the pictures themselves live in the frontend, which
// shows the default for a name it does not know.
const NAME_PATTERN = /^[a-z0-9-]{1,40}$/;
export const PROFILE_AVATAR_PREFIX = 'avatar:';

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export type HomeLocation = {
  street: string | null;
  district: string | null;
  city: string;
  postalCode: string | null;
  country: string;
  latitude: number;
  longitude: number;
};

/** What the signed-in user sees on their own profile. */
export type Profile = {
  // The unique nickname as typed.
  name: string;
  // When the nickname may be changed again; null: now (30 days after the last
  // change). Only its owner sees it.
  nicknameChangeableFrom: Date | null;
  joinedAt: Date;
  bio: string | null;
  image: string | null;
  // As everyone sees it: null in place of a gold cover without premium.
  cover: string | null;
  // The gold cover that comes back with premium; null when none waits.
  waitingCover: string | null;
  // Private: used for statistics and age checks, never shown to others.
  // Only the year of birth exists, never the full date.
  gender: Gender | null;
  birthYear: number | null;
  interests: Interest[];
  address: HomeLocation | null;
  travelRadiusKm: number | null;
  // What friends may see of the user's events. Only the owner sees it.
  friendVisibility: FriendVisibility;
  // The owner sees both scores whole, even below three ratings.
  ratings: ShownUserRatingScores;
};

/**
 * What another signed-in person sees: no gender, birth year, address
 * or e-mail (the visibility matrix: nobody sees the e-mail).
 */
export type PublicProfile = {
  id: string;
  name: string;
  bio: string | null;
  image: string | null;
  cover: string | null;
  interests: Interest[];
  /** Where the viewer stands with the person. Only the viewer gets it. */
  relation: FriendRelation;
  // ADR-0027: as an organizer and as a participant; others see neither
  // number below three revealed ratings.
  ratings: ShownUserRatingScores;
  // ADR-0031: whether the viewer blocked this person. Only ever about
  // the viewer's own choice; the blocked never learn of it.
  isBlockedByMe: boolean;
  /**
   * ADR-0041: whether the person has premium, for the badge on their
   * profile. Every signed-in viewer sees it, the owner too.
   */
  isPremium: boolean;
  /**
   * The first page of the person's upcoming events, only for a friend
   * and only when the person lets friends see them; absent otherwise.
   */
  upcomingEvents?: PersonEventPage;
  /** The first page of the past events, by the history switch the same way. */
  pastEvents?: PersonEventPage;
};

export type ProfileViolation =
  | NicknameViolation
  | 'NICKNAME_TAKEN'
  | 'NICKNAME_CHANGE_TOO_SOON'
  | 'IMAGE_FORMAT'
  | 'IMAGE_TOO_LARGE'
  | 'INVALID_GENDER'
  | 'INVALID_BIRTH_YEAR'
  | 'UNDERAGE'
  | 'BIRTH_YEAR_LOCKED';

/** Rules for the cover: one of the app's covers, or the user's own WebP picture. */
export function coverViolations(cover: string): ProfileViolation[] {
  if (NAME_PATTERN.test(cover)) return [];
  return cover.startsWith(PROFILE_AVATAR_PREFIX)
    ? ['IMAGE_FORMAT']
    : imageViolations(cover);
}

/** Rules for the picture: an illustration of the app or a WebP data URL. */
export function imageViolations(image: string): ProfileViolation[] {
  if (image.startsWith(PROFILE_AVATAR_PREFIX)) {
    return NAME_PATTERN.test(image.slice(PROFILE_AVATAR_PREFIX.length))
      ? []
      : ['IMAGE_FORMAT'];
  }
  if (!image.startsWith(PROFILE_IMAGE_PREFIX)) return ['IMAGE_FORMAT'];
  const payload = image.slice(PROFILE_IMAGE_PREFIX.length);
  if (!BASE64_PATTERN.test(payload)) return ['IMAGE_FORMAT'];
  return Buffer.from(payload, 'base64').length > PROFILE_IMAGE_MAX_BYTES
    ? ['IMAGE_TOO_LARGE']
    : [];
}

/** The same gender and year-of-birth rules as registration. */
export function privateDetailsViolations(
  gender: unknown,
  birthYear: unknown,
  today: Date,
): ProfileViolation[] {
  const violations: ProfileViolation[] = [];
  if (!GENDERS.includes(gender as Gender)) violations.push('INVALID_GENDER');
  const birthYearCode = birthYearViolation(birthYear, today);
  if (birthYearCode) violations.push(birthYearCode);
  return violations;
}

/**
 * ADR-0059: a year of birth once given stays. An account without one may fill
 * it in, and that is the only change there is.
 */
export const isBirthYearLocked = (
  saved: number | null,
  requested: number,
): boolean => saved !== null && saved !== requested;

// An account as the administration lists it.
export type AdminUserListItem = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  status: 'ACTIVE' | 'RESTRICTED' | 'BLOCKED' | 'DELETED';
  createdAt: Date;
};

// The account and the whole profile, private fields included (visibility
// matrix: Superadmin sees e-mail, year of birth, gender and location).
export type AdminUserDetail = {
  account: AdminUserListItem;
  profile: Profile;
};
