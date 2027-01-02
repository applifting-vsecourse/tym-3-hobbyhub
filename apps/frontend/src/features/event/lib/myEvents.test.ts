import { describe, expect, it } from "vitest"

import { anUpcoming, aPast, NOW } from "@/features/event/components/my-events/myEventsFixtures"
import {
  applicationActionOf,
  byMonth,
  splitNextEvent,
  timeUntil,
} from "@/features/event/lib/myEvents"

describe("splitNextEvent", () => {
  // What waits for an answer may never happen for them.
  it("takes the soonest event the person has a seat on or organizes", () => {
    const waiting = anUpcoming({ id: "waiting" }, { status: "PENDING" })
    const substitute = anUpcoming({ id: "substitute" }, { status: "SUBSTITUTE" })
    const hosted = anUpcoming({ id: "hosted" }, { status: "HOST" })
    const going = anUpcoming({ id: "going" })

    expect(splitNextEvent([waiting, substitute, hosted, going])).toEqual({
      next: hosted,
      others: [waiting, substitute, going],
    })
    expect(splitNextEvent([waiting])).toEqual({ next: null, others: [waiting] })
  })
})

describe("applicationActionOf", () => {
  it.each([
    ["APPROVED", "cancel"],
    ["PENDING", "withdraw"],
    ["SUBSTITUTE", null],
    ["HOST", null],
  ] as const)("offers %s the way out: %s", (status, action) => {
    expect(applicationActionOf(anUpcoming({}, { status }), NOW)).toBe(action)
  })

  it("offers nothing once the event has started", () => {
    expect(applicationActionOf(anUpcoming({ startAt: NOW }), NOW)).toBeNull()
  })
})

describe("timeUntil", () => {
  it.each([
    [new Date(2026, 9, 22, 8, 0, 20), "za 1 minutu"],
    [new Date(2026, 9, 22, 8, 45), "za 45 minut"],
    [new Date(2026, 9, 22, 11, 0), "za 3 hodiny"],
    [new Date(2026, 9, 23, 7, 0), "za 23 hodin"],
    [new Date(2026, 9, 23, 19, 0), "zítra"],
    // Two days by the calendar, though less than 48 hours away.
    [new Date(2026, 9, 24, 7, 0), "pozítří"],
    [new Date(2026, 9, 28, 19, 0), "za 6 dní"],
  ])("says how long until %s: %s", (startAt, words) => {
    expect(timeUntil(startAt, NOW, "cs")).toBe(words)
  })
})

describe("byMonth", () => {
  it("keeps the order and tells the years apart", () => {
    const on = (id: string, year: number, month: number) =>
      aPast({ id, startAt: new Date(year, month, 5, 18, 0) })
    const groups = byMonth([on("a", 2026, 9), on("b", 2026, 9), on("c", 2026, 8), on("d", 2025, 9)])

    expect(groups.map(({ key, events }) => [key, events.map(({ event }) => event.id)])).toEqual([
      ["2026-10", ["a", "b"]],
      ["2026-9", ["c"]],
      ["2025-10", ["d"]],
    ])
  })
})
