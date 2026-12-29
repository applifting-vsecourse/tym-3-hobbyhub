import { z } from "zod"

/**
 * The genders a person may give, the same as the server's `Gender`. One
 * list for the sign-up, the profile, the partner search and the people
 * outside the app on an event.
 */
export const GENDERS = ["MALE", "FEMALE"] as const
export const genderSchema = z.enum(GENDERS)
export type Gender = z.infer<typeof genderSchema>

export const GENDER_LABELS = {
  MALE: "auth.gender.male",
  FEMALE: "auth.gender.female",
} as const satisfies Record<Gender, string>
