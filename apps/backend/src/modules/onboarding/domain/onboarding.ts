import { Activity } from '@/modules/activity/domain/activity';
import { Level } from '@/modules/level/domain/level';

export const ONBOARDING_BIO_MAX_LENGTH = 300;
export const ONBOARDING_STREET_MAX_LENGTH = 200;
export const ONBOARDING_CITY_MAX_LENGTH = 100;
export const ONBOARDING_DISTRICT_MAX_LENGTH = 100;
export const ONBOARDING_POSTAL_CODE_MAX_LENGTH = 20;
export const ONBOARDING_COUNTRY_MAX_LENGTH = 100;

export const TRAVEL_RADIUS_MIN_KM = 5;
export const TRAVEL_RADIUS_MAX_KM = 100;
export const TRAVEL_RADIUS_DEFAULT_KM = 25;

// The steps the user can save or skip, in order. The summary that follows is
// not a step: it saves nothing.
export const ONBOARDING_STEPS = ['ACTIVITIES', 'LOCATION', 'PROFILE'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;

export type Interest = {
  activity: Activity;
  level: Level | null;
};

export type InterestInput = {
  activityId: string;
  levelId: string | null;
};

// Where the person lives, as picked from the suggestions: a town or its part is
// enough, a street is theirs to add (ADR-0063). The position always comes with
// it (user_home_location_all_or_nothing).
export type HomeAddress = {
  street: string | null;
  /** The part of the town, when it was picked instead of a street: "Praha 7". */
  district: string | null;
  city: string;
  postalCode: string | null;
  country: string;
  latitude: number;
  longitude: number;
};

export type Onboarding = {
  // How many steps are done or skipped. An interrupted wizard resumes at the
  // step after the last one done.
  stepsDone: number;
  // The wizard ended but the profile is not set up (see isProfileSetUp), so the
  // profile still asks to be finished. Worked out when read, never stored.
  skipped: boolean;
  // Set when the wizard ended, finished or skipped (ADR-0011).
  completedAt: Date | null;
  interests: Interest[];
  address: HomeAddress | null;
  travelRadiusKm: number | null;
  bio: string | null;
  // The profile picture the third step may set: a WebP data URL or an illustration.
  image: string | null;
};

/**
 * The wizard asks for a few, so the events it ends with have something to go
 * by. The profile keeps any number from one up.
 */
export const WIZARD_ACTIVITIES_MIN = 3;

export type OnboardingViolation =
  'NO_ACTIVITY' | 'TOO_FEW_ACTIVITIES' | 'DUPLICATE_ACTIVITY';

/** Rules for the picked activities; the codes are never thrown from here. */
export function interestViolations(
  items: readonly InterestInput[],
  min = 1,
): OnboardingViolation[] {
  const violations: OnboardingViolation[] = [];
  if (items.length === 0) violations.push('NO_ACTIVITY');
  else if (items.length < min) violations.push('TOO_FEW_ACTIVITIES');
  if (new Set(items.map((item) => item.activityId)).size !== items.length) {
    violations.push('DUPLICATE_ACTIVITY');
  }
  return violations;
}

/** 1-based position of a step in the wizard. */
export const stepNumber = (step: OnboardingStep): number =>
  ONBOARDING_STEPS.indexOf(step) + 1;

/**
 * The profile asks no more to be finished once there are activities and a
 * location; the bio and the photo are optional.
 */
export const isProfileSetUp = (
  onboarding: Pick<Onboarding, 'interests' | 'address'>,
): boolean => onboarding.interests.length > 0 && onboarding.address !== null;
