/** The three saving steps; the summary after them is a fourth screen. */
export const ONBOARDING_STEPS = ["ACTIVITIES", "LOCATION", "PROFILE"] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

/** Screens of the wizard: one per step. */
export const SCREEN_COUNT = ONBOARDING_STEPS.length
