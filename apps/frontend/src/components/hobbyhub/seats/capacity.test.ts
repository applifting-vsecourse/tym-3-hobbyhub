import {
  capacityLabel,
  missingCount,
  seatsPhaseOf,
  seatStates,
} from "@/components/hobbyhub/seats/capacity"
import { i18n } from "@/i18n"

describe("seatStates", () => {
  it("fills taken seats, then missing up to the minimum", () => {
    expect(seatStates({ taken: 7, min: 10 })).toEqual([
      ...Array<string>(7).fill("taken"),
      ...Array<string>(3).fill("missing"),
    ])
  })

  it("draws seats above the minimum as free", () => {
    expect(seatStates({ taken: 8, min: 10, max: 12 })).toEqual([
      ...Array<string>(8).fill("taken"),
      "missing",
      "missing",
      "free",
      "free",
    ])
  })

  it("never draws more seats than the capacity", () => {
    expect(seatStates({ taken: 12, min: 5 })).toEqual(Array(5).fill("taken"))
  })
})

describe("capacityLabel", () => {
  it("counts the free seats up to the maximum, not the people missing to the minimum", () => {
    expect(missingCount({ taken: 8, min: 10, max: 12 })).toBe(2)
    expect(capacityLabel(i18n.t, { taken: 7, min: 8, max: 10 })).toBe(
      "Obsazeno 7 z 10, 3 volná místa",
    )
  })

  it("says a full event is full", () => {
    expect(capacityLabel(i18n.t, { taken: 5, min: 5 })).toBe("Obsazeno 5 z 5, plno")
  })

  it.each(["running", "over"] as const)("offers no seats on an event that is %s", (phase) => {
    expect(capacityLabel(i18n.t, { taken: 7, min: 8, max: 10 }, phase)).toBe("Obsazeno 7 z 10")
  })
})

describe("seatsPhaseOf", () => {
  const event = { startAt: new Date(2026, 9, 22, 19, 0), endAt: new Date(2026, 9, 22, 21, 0) }

  it.each([
    ["upcoming", "before the start", new Date(2026, 9, 22, 18, 59)],
    ["running", "from the start on", new Date(2026, 9, 22, 19, 0)],
    ["over", "from the end on", new Date(2026, 9, 22, 21, 0)],
  ] as const)("is %s %s", (phase, _, now) => {
    expect(seatsPhaseOf(event, now)).toBe(phase)
  })

  it("is over for an event called off, whenever it was to start", () => {
    expect(seatsPhaseOf(event, new Date(2026, 9, 1), true)).toBe("over")
  })
})
