import type { TFunction } from "i18next"
import { z } from "zod"

import { GROUP_LIMITS, type CreateGroupInput } from "@/features/group/api/groupSchemas"

export type ActivityOption = {
  id: string
  label: string
  icon: string
}

// Characters as the server and database count them: an emoji is one, not the
// two UTF-16 units of `string.length`.
const charCount = (value: string) => [...value].length

// Built per render so validation messages follow the current language.
export const createSchema = (t: TFunction) => {
  const text = (max: number) =>
    z
      .string()
      .trim()
      .refine((value) => charCount(value) <= max, t("groups.validation.tooLong", { count: max }))

  return z.object({
    name: text(GROUP_LIMITS.nameMax)
      .refine((value) => value.length > 0, t("groups.validation.nameRequired"))
      .refine(
        (value) => value.length === 0 || charCount(value) >= GROUP_LIMITS.nameMin,
        t("groups.validation.nameTooShort", { count: GROUP_LIMITS.nameMin }),
      ),
    activityId: z.string().min(1, t("groups.validation.activityRequired")),
    // The place is picked from the address search, so it comes with its position.
    locationName: text(GROUP_LIMITS.locationMax).refine(
      (value) => value.length > 0,
      t("groups.validation.locationRequired"),
    ),
    usualSchedule: text(GROUP_LIMITS.scheduleMax),
    tagline: text(GROUP_LIMITS.taglineMax),
    approvalMode: z.enum(["OPEN", "APPROVAL"]),
    meetingDays: z.array(z.number().int().min(1).max(7)),
    // The position of the place picked in the address search; both or none.
    latitude: z.number({ error: t("groups.validation.locationRequired") }),
    longitude: z.number({ error: t("groups.validation.locationRequired") }),
    description: text(GROUP_LIMITS.descriptionMax).min(
      1,
      t("groups.validation.descriptionRequired"),
    ),
  })
}

export type GroupFormValues = z.infer<ReturnType<typeof createSchema>>

export const defaultValues: Partial<GroupFormValues> = {
  name: "",
  activityId: "",
  locationName: "",
  usualSchedule: "",
  tagline: "",
  approvalMode: "APPROVAL",
  meetingDays: [],
  description: "",
}

// Optional fields left empty are not sent at all.
export const toInput = ({
  usualSchedule,
  tagline,
  ...values
}: GroupFormValues): CreateGroupInput => ({
  ...values,
  usualSchedule: usualSchedule || undefined,
  tagline: tagline || undefined,
  meetingDays: values.meetingDays.length > 0 ? values.meetingDays : undefined,
})

// Only the types: what the fields allow is checked again before saving.
const draftSchema = z
  .object({
    name: z.string(),
    activityId: z.string(),
    locationName: z.string(),
    usualSchedule: z.string(),
    tagline: z.string(),
    approvalMode: z.enum(["OPEN", "APPROVAL"]),
    meetingDays: z.array(z.number().int().min(1).max(7)),
    latitude: z.number(),
    longitude: z.number(),
    description: z.string(),
  })
  .partial()

/**
 * The typed group back from the browser's storage, over the defaults; null when
 * it is not one, so a stale or tampered draft cannot break the form.
 */
export const restoreValues = (draft: unknown): Partial<GroupFormValues> | null => {
  const parsed = draftSchema.safeParse(draft)
  return parsed.success ? { ...defaultValues, ...parsed.data } : null
}
