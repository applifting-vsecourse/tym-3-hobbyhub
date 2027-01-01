import type { TFunction } from "i18next"
import { z } from "zod"

import { BIO_MAX_LENGTH } from "@/lib/bio"
import { NICKNAME_LIMITS, NICKNAME_MESSAGES, nicknameProblem } from "@/lib/nickname"

import type { Profile } from "@/features/profile/api/profileSchemas"

// Built per render so validation messages follow the current language.
// `savedNickname` is the nickname the profile has now: kept as it is, it is
// no change and the rules for a new one do not apply (an older nickname may
// predate them, ADR-0025).
export const createEditProfileSchema = (t: TFunction, savedNickname: string) =>
  z.object({
    // The unique nickname; whether it is free is asked while typing.
    name: z
      .string()
      .trim()
      .superRefine((value, context) => {
        if (value === savedNickname) return
        const problem = nicknameProblem(value)
        if (problem) {
          context.addIssue({
            code: "custom",
            message: t(NICKNAME_MESSAGES[problem], NICKNAME_LIMITS),
          })
        }
      }),
    bio: z
      .string()
      .trim()
      .refine(
        (value) => [...value].length <= BIO_MAX_LENGTH,
        t("profile.public.bioTooLong", { max: BIO_MAX_LENGTH }),
      ),
    image: z.string().nullable(),
    cover: z.string().nullable(),
    selection: z.array(z.object({ activityId: z.string(), levelId: z.string().nullable() })),
  })

export type EditProfileValues = z.infer<ReturnType<typeof createEditProfileSchema>>

/** The saved profile as the form holds it. */
export const editValuesOf = (profile: Profile): EditProfileValues => ({
  name: profile.name,
  bio: profile.bio ?? "",
  image: profile.image,
  cover: profile.cover,
  selection: profile.interests.map((interest) => ({
    activityId: interest.activity.id,
    levelId: interest.level?.id ?? null,
  })),
})
