import { z } from "zod"

import { genderSchema, type Gender } from "@/lib/gender"
import { userRatingScoresSchema } from "@/lib/ratingScore"

const activitySchema = z.object({ id: z.string(), name: z.string(), icon: z.string() })

const interestSchema = z.object({
  activity: activitySchema,
  level: z.object({ id: z.string(), name: z.string() }).nullable(),
})

// The home address: all of it, with the position.
export const homeAddressSchema = z.object({
  street: z.string(),
  city: z.string(),
  postalCode: z.string(),
  country: z.string(),
  latitude: z.number(),
  longitude: z.number(),
})

export type HomeAddress = z.infer<typeof homeAddressSchema>

export type UpdateLocationInput = HomeAddress & { travelRadiusKm: number }

export type ActivityOption = z.infer<typeof activitySchema>

export type SaveInterestsInput = {
  items: { activityId: string; levelId: string | null }[]
}

/** My own profile: the public parts and the private ones only I see. */
export const profileSchema = z.object({
  /** The public nickname, unique. */
  name: z.string(),
  /** When the nickname may be changed again; null = now. Only I see it. */
  nicknameChangeableFrom: z.coerce.date().nullable(),
  /** When the account was created. */
  joinedAt: z.coerce.date(),
  bio: z.string().nullable(),
  /** A WebP data URL. */
  image: z.string().nullable(),
  /** The chosen cover id; null = the default of the first sport. */
  cover: z.string().nullable(),
  /** The gold cover that comes back once premium is renewed. */
  waitingCover: z.string().nullable().optional(),
  gender: genderSchema.nullable(),
  /** Only the year, never the full date. */
  birthYear: z.number().int().nullable(),
  interests: z.array(interestSchema),
  address: homeAddressSchema.nullable(),
  /** How far from the address I travel, in km; null without an address. */
  travelRadiusKm: z.number().nullable(),
  /** Friends see the past events. Only I see this switch. */
  friendsSeeEventHistory: z.boolean(),
  /** Friends see the upcoming events and my name in an event's detail. */
  friendsSeeUpcomingEvents: z.boolean(),
  /** My scores as an organizer and as a participant, always whole. */
  ratings: userRatingScoresSchema,
})

export type Profile = z.infer<typeof profileSchema>

/**
 * Someone else's profile: no gender, birth year, address or e-mail.
 */
export const publicProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Where I stand with the person; the same values as the friendship feature's. */
  relation: z.enum(["none", "request_sent", "request_received", "friends"]),
  bio: z.string().nullable(),
  image: z.string().nullable(),
  cover: z.string().nullable(),
  interests: z.array(interestSchema),
  /** Both numbers null below three ratings. */
  ratings: userRatingScoresSchema,
  /** Whether I blocked this person; never whether they blocked me. */
  isBlockedByMe: z.boolean(),
  /** ADR-0041: whether the person has premium, for the badge. */
  isPremium: z.boolean().optional(),
  /**
   * The first page of a friend's upcoming events, only when they let
   * friends see them; absent otherwise. The event feature reads it.
   */
  upcomingEvents: z.unknown().optional(),
  /** The first page of the past events, by the history switch the same way. */
  pastEvents: z.unknown().optional(),
})

export type PublicProfile = z.infer<typeof publicProfileSchema>

export type UpdateProfileInput = {
  name?: string
  bio?: string | null
  image?: string | null
  cover?: string | null
}

/**
 * `PUT /profile/private`: the gender with the year of birth, the two
 * switches of what friends see, or both, saved in one write. Each pair is sent
 * whole or not at all; the server refuses half of one.
 */
export type UpdatePrivateDetailsInput = {
  gender?: Gender
  birthYear?: number
  friendsSeeEventHistory?: boolean
  friendsSeeUpcomingEvents?: boolean
}
