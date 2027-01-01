import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import { eventPinOf } from "@/features/event/lib/eventPin"

const NOW = new Date(2026, 9, 22, 12, 0)
const event = {
  startAt: new Date(2026, 9, 22, 19, 0),
  endAt: new Date(2026, 9, 22, 21, 0),
  maxParticipants: 10,
}
const pinOf = (takenCount: number, times: Partial<typeof event> = {}) =>
  eventPinOf(i18n.t, { ...event, takenCount, ...times }, NOW, "cs")

describe("eventPinOf", () => {
  it.each([
    [2, "8 volných", "8 volných míst"],
    [7, "3 volná", "3 volná místa"],
    [9, "1 volné", "1 volné místo"],
  ])("with %i of 10 taken is open and says %s", (taken, label, seats) => {
    expect(pinOf(taken)).toEqual({ state: "open", label, seats })
  })

  it("closes a full event and says so", () => {
    expect(pinOf(10)).toEqual({ state: "closed", label: "Plno", seats: "plno" })
  })

  it("closes an event that has started, without a count", () => {
    const startAt = new Date(2026, 9, 22, 11, 0)
    expect(pinOf(7, { startAt })).toEqual({ state: "closed", seats: "probíhá" })
  })

  it("does not say that an event runs once it has ended", () => {
    const startAt = new Date(2026, 9, 22, 9, 0)
    const endAt = new Date(2026, 9, 22, 11, 0)
    expect(pinOf(7, { startAt, endAt })).toEqual({ state: "closed", seats: "proběhlo" })
  })
})
