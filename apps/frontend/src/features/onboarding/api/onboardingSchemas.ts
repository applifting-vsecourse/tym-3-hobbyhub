import { z } from "zod"

import { homeAddressSchema, type HomeAddress } from "@/lib/homeAddress"

/** The fewest activities the first step takes; mirrors the server. */
export const WIZARD_ACTIVITIES_MIN = 3

// What the wizard needs of an activity; the activity feature owns the full one.
export const activityOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string(),
})

export type ActivityOption = z.infer<typeof activityOptionSchema>

// What the wizard needs of a level; the level feature owns the full one.
export const levelOptionSchema = z.object({ id: z.string(), name: z.string() })

export const interestSchema = z.object({
  activity: activityOptionSchema,
  level: levelOptionSchema.nullable(),
})

export const onboardingSchema = z.object({
  /** Steps done or skipped, 0 to 3. */
  stepsDone: z.number(),
  /** The wizard ended but there are no activities or no home address yet. */
  skipped: z.boolean(),
  /** Set once the wizard ended, finished or skipped. */
  completedAt: z.coerce.date().nullable(),
  interests: z.array(interestSchema),
  address: homeAddressSchema.nullable(),
  travelRadiusKm: z.number().nullable(),
  bio: z.string().nullable(),
  /** The profile picture: a WebP data URL or `avatar:<name>`. */
  image: z.string().nullable(),
})

export type Onboarding = z.infer<typeof onboardingSchema>

export type SaveActivitiesInput = {
  items: { activityId: string; levelId: string | null }[]
}
export type SaveLocationInput = HomeAddress & { travelRadiusKm: number }
/** `image` left out keeps the picture as it is; `null` removes it. */
export type SaveProfileInput = { bio?: string; image?: string | null }
