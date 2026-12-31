import { describe, expect, it } from "vitest"

import { sampleStart } from "@/features/premium/lib/sampleEvents"

describe("sampleStart", () => {
  it("is the next such weekday at the time of the event", () => {
    // A Thursday.
    const now = new Date(2026, 11, 31, 12, 0)

    expect(sampleStart("floorball", now)).toEqual(new Date(2027, 0, 5, 19, 0))
    expect(sampleStart("volleyball", now)).toEqual(new Date(2027, 0, 3, 18, 0))
  })

  it("is a week away on the very weekday of the event", () => {
    const thursday = new Date(2026, 11, 31, 8, 0)

    expect(sampleStart("running", thursday)).toEqual(new Date(2027, 0, 7, 18, 0))
  })

  it("moves on by whole weeks for a repeated event", () => {
    const now = new Date(2026, 11, 31, 12, 0)

    expect(sampleStart("volleyball", now, 2)).toEqual(new Date(2027, 0, 17, 18, 0))
  })
})
