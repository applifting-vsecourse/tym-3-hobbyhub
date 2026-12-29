import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

export const STEPS = ["what", "who", "details"] as const
export type Step = (typeof STEPS)[number]

// Which fields each step of the phone wizard checks before moving on.
export const STEP_FIELDS: Record<Step, (keyof EventFormValues)[]> = {
  what: [
    "activityId",
    "title",
    "startDate",
    "startTime",
    "durationChoice",
    "durationHours",
    "durationMinutes",
    "street",
    "city",
    "postalCode",
    "country",
    "placeName",
    "accessNote",
    "addressVisibility",
  ],
  who: [
    "minParticipants",
    "maxParticipants",
    "externalOccupiedSpots",
    "externalGroups",
    "visibility",
    "approvalMode",
    "allowsSubstitutes",
    "hasSubstituteLimit",
    "maxSubstitutes",
    "contributionAmount",
    "contributionNote",
  ],
  details: ["description", "equipment", "externalChatUrl", "contact"],
}

/** Index of the first step with a field among `errors`; -1 when none has one. */
export const firstBrokenStep = (errors: Partial<Record<keyof EventFormValues, unknown>>) =>
  STEPS.findIndex((step) => STEP_FIELDS[step].some((field) => field in errors))
