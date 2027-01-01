import i18n from "i18next"
import { describe, expect, it } from "vitest"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import { shortStepSummary, stepSummary } from "@/features/event/lib/eventFormSummary"
import { defaultValues } from "@/features/event/lib/eventFormValues"

const t = i18n.getFixedT("cs")
const words = {
  t,
  locale: "cs",
  activities: [
    {
      id: "a",
      label: "Florbal",
      icon: "florbal",
      defaultMinParticipants: 8,
      defaultMaxParticipants: 12,
    },
  ],
}
const values = (changes: Partial<EventFormValues> = {}): EventFormValues => ({
  ...defaultValues(t),
  ...changes,
})

describe("shortStepSummary", () => {
  it("gives the day without the year and the place without the whole address", () => {
    const filled = values({
      startDate: "2027-01-14",
      startTime: "19:00",
      street: "Chabařovická 4",
      city: "Praha",
    })
    expect(shortStepSummary("when", filled, words)).toBe("čt 14. 1. · 19:00")
    expect(shortStepSummary("place", filled, words)).toBe("Chabařovická 4, Praha")
    expect(shortStepSummary("place", { ...filled, placeName: "ZŠ Kobylisy" }, words)).toBe(
      "ZŠ Kobylisy, Praha",
    )
  })

  it("leaves out what is not filled in", () => {
    expect(shortStepSummary("name", values(), words)).toBe("")
    expect(shortStepSummary("when", values(), words)).toBe("")
  })
})

describe("stepSummary", () => {
  it("counts the end from the length, and does without one that is not a number", () => {
    const when = { startDate: "2027-01-14", startTime: "19:00" }
    expect(stepSummary("when", values(when), words)).toBe("čt 14. 1. 2027 · 19:00–21:00")
    expect(
      stepSummary("when", values({ ...when, durationChoice: "custom", durationHours: "x" }), words),
    ).toBe("čt 14. 1. 2027 · 19:00")
  })

  it("leaves the end out when the hours lead past the last date there is", () => {
    const far = {
      startDate: "2027-01-14",
      startTime: "19:00",
      durationChoice: "custom",
      durationHours: "9999999999",
    }
    expect(stepSummary("when", values(far), words)).toBe("čt 14. 1. 2027 · 19:00")
  })

  it("says how many people, how they get in and what it costs", () => {
    expect(stepSummary("who", values(), words)).toBe("2 až 4 lidé · ručně")
    expect(
      stepSummary(
        "who",
        values({
          minParticipants: 10,
          maxParticipants: 10,
          approvalMode: "AUTOMATIC",
          contributionAmount: "80,5",
        }),
        words,
      ),
    ).toBe("10 lidí · automaticky · 80,5\u00a0Kč")
  })

  it("mentions the photo only when there is none", () => {
    expect(stepSummary("details", values({ description: "Hra." }), words)).toBe("Bez fotky · Hra.")
    expect(
      stepSummary("details", values({ description: "Hra.", imageUrl: "florbal" }), words),
    ).toBe("Hra.")
  })
})
