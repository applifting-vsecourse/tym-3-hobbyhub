import { describe, expect, it } from "vitest"

import { firstBrokenStep, STEP_FIELDS, STEPS } from "@/features/event/lib/eventFormSteps"

describe("STEP_FIELDS", () => {
  it("puts every field on one step only", () => {
    const fields = STEPS.flatMap((step) => STEP_FIELDS[step])
    expect(new Set(fields).size).toBe(fields.length)
  })
})

describe("firstBrokenStep", () => {
  it("finds the earliest step with an error", () => {
    expect(firstBrokenStep({ contact: {}, startTime: {} })).toBe(0)
    expect(firstBrokenStep({ contact: {}, maxParticipants: {} })).toBe(1)
    expect(firstBrokenStep({ contact: {} })).toBe(2)
  })

  it("says -1 without errors", () => {
    expect(firstBrokenStep({})).toBe(-1)
  })
})
