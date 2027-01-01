import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

/** The parts of the form: one after another for a new event, sections of one page for an edit. */
export const STEPS = ["name", "when", "place", "who", "details"] as const
export type Step = (typeof STEPS)[number]

/** The steps of one event: an online one has no place to ask for. */
export const stepsOf = (isOnline: boolean): readonly Step[] =>
  isOnline ? STEPS.filter((step) => step !== "place") : STEPS

// Which fields each step checks before moving on.
export const STEP_FIELDS: Record<Step, (keyof EventFormValues)[]> = {
  name: ["activityId", "title"],
  when: ["startDate", "startTime", "durationChoice", "durationHours", "durationMinutes"],
  place: [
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

/** The steps with a field among `errors`, from the first one. */
export const brokenSteps = (errors: Partial<Record<keyof EventFormValues, unknown>>) =>
  STEPS.filter((step) => STEP_FIELDS[step].some((field) => field in errors))
