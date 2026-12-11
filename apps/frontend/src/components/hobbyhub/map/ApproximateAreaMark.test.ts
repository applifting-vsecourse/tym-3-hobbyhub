import { describe, expect, it } from "vitest"

import { metresPerPixel } from "@/components/hobbyhub/map/ApproximateAreaMark"

describe("metresPerPixel", () => {
  it("halves with every step of zoom", () => {
    expect(metresPerPixel(50, 13)).toBeCloseTo(metresPerPixel(50, 12) / 2, 6)
  })

  it("is about 6 m in Prague at zoom 13", () => {
    expect(metresPerPixel(50.085, 13)).toBeGreaterThan(6)
    expect(metresPerPixel(50.085, 13)).toBeLessThan(6.3)
  })

  it("shrinks away from the equator", () => {
    expect(metresPerPixel(60, 10)).toBeLessThan(metresPerPixel(0, 10))
  })
})
