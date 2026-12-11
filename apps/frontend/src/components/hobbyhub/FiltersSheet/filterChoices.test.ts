import { describe, expect, it } from "vitest"

import {
  activityLabelOf,
  datePresets,
  groupSortChoices,
  isSameRange,
} from "@/components/hobbyhub/FiltersSheet/filterChoices"

const WEEK = { dateFrom: "2026-12-09", dateTo: "2026-12-13" }
const WEEKEND = { dateFrom: "2026-12-12", dateTo: "2026-12-13" }
const SUNDAY = { dateFrom: "2026-12-13", dateTo: "2026-12-13" }

describe("datePresets", () => {
  it("offers the week and the weekend", () => {
    expect(datePresets(WEEK, WEEKEND)).toEqual([
      { key: "week", range: WEEK },
      { key: "weekend", range: WEEKEND },
    ])
  })

  it("offers one chip on a Sunday, when the two are the same", () => {
    expect(datePresets(SUNDAY, SUNDAY)).toEqual([{ key: "weekend", range: SUNDAY }])
  })
})

describe("isSameRange", () => {
  it("compares both ends", () => {
    expect(isSameRange(WEEKEND, { ...WEEKEND })).toBe(true)
    expect(isSameRange(WEEKEND, WEEK)).toBe(false)
  })
})

describe("groupSortChoices", () => {
  it("offers the nearest only with a place to measure from", () => {
    expect(groupSortChoices(false)).toEqual(["newest", "members"])
    expect(groupSortChoices(true)).toEqual(["newest", "members", "nearest"])
  })
})

describe("activityLabelOf", () => {
  it("names a known activity and nothing else", () => {
    const options = [{ id: "florbal", label: "Florbal", icon: "florbal" }]
    expect(activityLabelOf(options, "florbal")).toBe("Florbal")
    expect(activityLabelOf(options, "gone")).toBeUndefined()
  })
})
