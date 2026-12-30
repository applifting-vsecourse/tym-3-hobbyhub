import { describe, expect, it } from "vitest"

import { calendarDaysUntil } from "@/lib/calendarDays"

describe("calendarDaysUntil", () => {
  it.each([
    ["later today", new Date(2026, 11, 29, 23, 0), 0],
    ["just after midnight", new Date(2026, 11, 30, 0, 5), 1],
    ["in the new year", new Date(2027, 0, 1, 8, 0), 3],
    ["yesterday", new Date(2026, 11, 28, 23, 59), -1],
  ])("%s", (_name, date, days) => {
    expect(calendarDaysUntil(date, new Date(2026, 11, 29, 20, 0))).toBe(days)
  })

  // The night of the change is an hour shorter.
  it("counts whole days over a change to daylight saving time", () => {
    expect(calendarDaysUntil(new Date(2027, 2, 29, 0, 30), new Date(2027, 2, 27, 23, 0))).toBe(2)
  })
})
