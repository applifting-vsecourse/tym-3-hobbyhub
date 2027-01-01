import type { TFunction } from "i18next"
import { z } from "zod"

import { BIRTH_YEAR_MESSAGES, birthYearProblem } from "@/lib/birthYear"
import { genderSchema } from "@/lib/gender"
import {
  TRAVEL_RADIUS_DEFAULT_KM,
  TRAVEL_RADIUS_MAX_KM,
  TRAVEL_RADIUS_MIN_KM,
} from "@/lib/travelRadius"

import type { Profile } from "@/features/profile/api/profileSchemas"

// Built per render so validation messages follow the current language.
export const createPrivacySchema = (t: TFunction) =>
  z
    .object({
      // Picked from the suggestions; the address is saved whole or not at all.
      address: z
        .object({
          label: z.string(),
          street: z.string(),
          city: z.string(),
          postalCode: z.string(),
          country: z.string(),
          latitude: z.number(),
          longitude: z.number(),
        })
        .nullable(),
      // Counted from the address, so it is saved only with one.
      travelRadiusKm: z.number().min(TRAVEL_RADIUS_MIN_KM).max(TRAVEL_RADIUS_MAX_KM),
      // What friends see of the events.
      friendsSeeEventHistory: z.boolean(),
      friendsSeeUpcomingEvents: z.boolean(),
      // An account made another way may have neither; both or none are saved.
      gender: genderSchema.optional(),
      // The typed year; only the year is kept, never the full date.
      birthYear: z.string().superRefine((value, context) => {
        const problem = birthYearProblem(value, new Date())
        // An empty year is checked together with the gender below.
        if (problem && problem !== "required") {
          context.addIssue({ code: "custom", message: t(BIRTH_YEAR_MESSAGES[problem]) })
        }
      }),
    })
    .superRefine((values, context) => {
      const hasBirthYear = values.birthYear.trim() !== ""
      if (values.gender && !hasBirthYear) {
        context.addIssue({
          code: "custom",
          path: ["birthYear"],
          message: t(BIRTH_YEAR_MESSAGES.required),
        })
      }
      if (hasBirthYear && !values.gender) {
        context.addIssue({
          code: "custom",
          path: ["gender"],
          message: t("auth.validation.genderRequired"),
        })
      }
    })

export type PrivacyValues = z.infer<ReturnType<typeof createPrivacySchema>>

/** What the server has, as the form holds it. */
export const privacyValuesOf = (profile: Profile): PrivacyValues => ({
  address: profile.address && {
    ...profile.address,
    label: `${profile.address.street}, ${profile.address.postalCode} ${profile.address.city}, ${profile.address.country}`,
  },
  travelRadiusKm: profile.travelRadiusKm ?? TRAVEL_RADIUS_DEFAULT_KM,
  friendsSeeEventHistory: profile.friendsSeeEventHistory,
  friendsSeeUpcomingEvents: profile.friendsSeeUpcomingEvents,
  gender: profile.gender ?? undefined,
  birthYear: profile.birthYear === null ? "" : String(profile.birthYear),
})
