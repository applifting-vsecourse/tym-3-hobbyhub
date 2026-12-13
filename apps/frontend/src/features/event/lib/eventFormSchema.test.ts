import type { TFunction } from "i18next"
import { describe, expect, it } from "vitest"

import { createSchema, customDurationMinutes } from "@/features/event/lib/eventFormSchema"
import { defaultValues } from "@/features/event/lib/eventFormValues"

const t = ((key: string) => key) as unknown as TFunction
const NOW = new Date(2030, 0, 10, 12, 0)

// A new event that passes every rule; each test breaks one thing.
const valid = () => ({
  ...defaultValues(t),
  activityId: "a-florbal",
  title: "Čtvrteční florbal",
  startDate: "2030-01-15",
  startTime: "19:00",
  street: "Chabařovická 4",
  city: "Praha",
  postalCode: "182 00",
  description: "Přátelský zápas.",
})

const issuesOf = (
  values: ReturnType<typeof valid>,
  { approvedCount = 0, isOnline = false } = {},
) => {
  const result = createSchema(t, () => NOW, approvedCount, isOnline).safeParse(values)
  return result.success
    ? []
    : result.error.issues.map((issue) => [issue.path.join("."), issue.message])
}

describe("customDurationMinutes", () => {
  it.each([
    [{ durationHours: "1", durationMinutes: "30" }, 90],
    [{ durationHours: "", durationMinutes: "45" }, 45],
    [{ durationHours: " ", durationMinutes: "" }, 0],
    [{ durationHours: "1.5", durationMinutes: "" }, null],
    [{ durationHours: "-1", durationMinutes: "0" }, null],
  ])("reads %j as %j minutes", (values, minutes) => {
    expect(customDurationMinutes(values)).toBe(minutes)
  })
})

describe("createSchema", () => {
  it("takes a whole new event", () => {
    expect(issuesOf(valid())).toEqual([])
  })

  it("asks for the activity, the title and the description", () => {
    expect(issuesOf({ ...valid(), activityId: "", title: " ", description: "" })).toEqual([
      ["activityId", "events.validation.activityRequired"],
      ["title", "events.validation.titleRequired"],
      ["description", "events.validation.descriptionRequired"],
    ])
  })

  it("counts an emoji as one character", () => {
    expect(issuesOf({ ...valid(), title: "⚽⚽⚽" })).toEqual([])
    expect(issuesOf({ ...valid(), title: "⚽⚽" })).toEqual([
      ["title", "events.validation.titleTooShort"],
    ])
  })

  it("refuses a start that is not in the future", () => {
    expect(issuesOf({ ...valid(), startDate: "2030-01-10", startTime: "12:00" })).toEqual([
      ["startTime", "events.validation.startInPast"],
    ])
  })

  it("refuses a custom duration under a quarter of an hour", () => {
    const custom = {
      ...valid(),
      durationChoice: "custom",
      durationHours: "",
      durationMinutes: "10",
    }
    expect(issuesOf(custom)).toEqual([["durationMinutes", "events.validation.durationTooShort"]])
    expect(issuesOf({ ...custom, durationMinutes: "15" })).toEqual([])
  })

  it("puts the rules between the counts on the field to change", () => {
    expect(issuesOf({ ...valid(), minParticipants: 5, maxParticipants: 4 })).toEqual([
      ["maxParticipants", "events.validation.maxBelowMin"],
    ])
    expect(issuesOf({ ...valid(), externalOccupiedSpots: 5 })).toEqual([
      ["externalOccupiedSpots", "events.validation.occupiedAboveMax"],
    ])
  })

  it("keeps room for the people already approved", () => {
    const values = { ...valid(), maxParticipants: 4, externalOccupiedSpots: 2 }
    expect(issuesOf(values, { approvedCount: 2 })).toEqual([])
    expect(issuesOf(values, { approvedCount: 3 })).toEqual([
      ["maxParticipants", "events.validation.maxBelowOccupied"],
    ])
  })

  it("asks for the amount when there is a note about it", () => {
    expect(issuesOf({ ...valid(), contributionNote: "na hřiště" })).toEqual([
      ["contributionAmount", "events.validation.amountRequiredForNote"],
    ])
    expect(issuesOf({ ...valid(), contributionAmount: "80,50" })).toEqual([])
    expect(issuesOf({ ...valid(), contributionAmount: "80.505" })).toEqual([
      ["contributionAmount", "events.validation.amountInvalid"],
    ])
  })

  it("checks the chat link and the contact", () => {
    expect(
      issuesOf({ ...valid(), externalChatUrl: "t.me/skupina", contact: "zavolej mi" }),
    ).toEqual([
      ["externalChatUrl", "events.validation.chatUrlInvalid"],
      ["contact", "events.validation.contactInvalid"],
    ])
  })

  it("does not ask an online event for an address", () => {
    const online = {
      ...valid(),
      venueType: "ONLINE" as const,
      street: "",
      city: "",
      postalCode: "",
    }
    expect(issuesOf(online, { isOnline: true })).toEqual([])
    expect(issuesOf(online).map(([path]) => path)).toEqual(["street", "city", "postalCode"])
  })
})
