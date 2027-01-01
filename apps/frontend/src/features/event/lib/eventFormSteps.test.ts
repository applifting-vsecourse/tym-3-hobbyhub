import { describe, expect, it } from "vitest"

import { brokenSteps, STEP_FIELDS, STEPS, stepsOf } from "@/features/event/lib/eventFormSteps"

describe("STEP_FIELDS", () => {
  it("puts every field on one step only", () => {
    const fields = STEPS.flatMap((step) => STEP_FIELDS[step])
    expect(new Set(fields).size).toBe(fields.length)
  })
})

describe("stepsOf", () => {
  it("leaves the place out for an online event", () => {
    expect(stepsOf(false)).toEqual(["name", "when", "place", "who", "details"])
    expect(stepsOf(true)).toEqual(["name", "when", "who", "details"])
  })
})

describe("brokenSteps", () => {
  it("finds the steps with an error, the earliest first", () => {
    expect(brokenSteps({ contact: {}, city: {}, startTime: {} })).toEqual([
      "when",
      "place",
      "details",
    ])
    expect(brokenSteps({})).toEqual([])
  })
})
