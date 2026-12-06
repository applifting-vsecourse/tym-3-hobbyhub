import { z } from "zod"

// #302, ADR-0038: Najdi parťáka. What the server sends; the card never holds
// the age, the home or an exact distance.

export const GENDERS = ["MALE", "FEMALE"] as const
export const genderSchema = z.enum(GENDERS)
export type Gender = z.infer<typeof genderSchema>

export const PARTNER_DISTANCE_BANDS = ["UP_TO_5", "UP_TO_15", "UP_TO_30", "OVER_30"] as const
export const partnerDistanceSchema = z.enum(PARTNER_DISTANCE_BANDS)
export type PartnerDistance = z.infer<typeof partnerDistanceSchema>

export const partnerSettingsSchema = z.object({
  isEnabled: z.boolean(),
  /** Shown to searchers; only then may the owner filter by gender. */
  showsGender: z.boolean(),
  /** The profile has a gender to show at all. */
  hasGender: z.boolean(),
  /** The deck needs a home. */
  hasHome: z.boolean(),
})
export type PartnerSettings = z.infer<typeof partnerSettingsSchema>

export const partnerAllowanceSchema = z.object({
  /** "Chci hrát spolu" left today; null: no limit (premium). */
  likesLeft: z.number().int().nullable(),
  likesPerDay: z.number().int(),
  /** The next midnight in Prague. */
  resetsAt: z.coerce.date(),
})
export type PartnerAllowance = z.infer<typeof partnerAllowanceSchema>

export const partnerCardSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
  cover: z.string().nullable(),
  bio: z.string().nullable(),
  sharedActivities: z.array(
    z.object({
      activity: z.object({ id: z.string(), name: z.string(), icon: z.string() }),
      level: z.object({ id: z.string(), name: z.string() }).nullable(),
    }),
  ),
  distance: partnerDistanceSchema,
  sharedGroups: z.array(z.object({ id: z.string(), name: z.string() })),
  eventsCount: z.number().int(),
  /** Only when the person shows it. */
  gender: genderSchema.nullable(),
})
export type PartnerCard = z.infer<typeof partnerCardSchema>

export const partnerDeckSchema = z.object({
  settings: partnerSettingsSchema,
  allowance: partnerAllowanceSchema,
  cards: z.array(partnerCardSchema),
})
export type PartnerDeck = z.infer<typeof partnerDeckSchema>

export const PARTNER_SWIPE_DIRECTIONS = ["LIKE", "PASS"] as const
export type PartnerSwipeDirection = (typeof PARTNER_SWIPE_DIRECTIONS)[number]

export const partnerSwipeSchema = z.object({
  /** MATCHED: the other one liked back, we are friends now. */
  result: z.enum(["PASSED", "LIKED", "MATCHED"]),
  allowance: partnerAllowanceSchema,
})
export type PartnerSwipe = z.infer<typeof partnerSwipeSchema>
