import { describe, expect, it } from "vitest"

import {
  EMPTY_FILTERS,
  filterDraftErrors,
  isNumberRangeReversed,
  isRangeValueValid,
  RANGE_LIMITS,
} from "@/lib/eventFilters"

describe("isNumberRangeReversed", () => {
  it("is false while either end is open", () => {
    expect(isNumberRangeReversed()).toBe(false)
    expect(isNumberRangeReversed("5", "")).toBe(false)
    expect(isNumberRangeReversed("", "5")).toBe(false)
  })

  it("is true only when the start is past the end", () => {
    expect(isNumberRangeReversed("10", "5")).toBe(true)
    expect(isNumberRangeReversed("5", "5")).toBe(false)
    expect(isNumberRangeReversed("5", "10")).toBe(false)
  })

  it("compares numbers, not text", () => {
    expect(isNumberRangeReversed("9", "10")).toBe(false)
    expect(isNumberRangeReversed(12, 3)).toBe(true)
  })
})

describe("isRangeValueValid", () => {
  it("takes an empty value as no bound", () => {
    expect(isRangeValueValid("price", "")).toBe(true)
  })

  it("takes up to two decimals for price and duration", () => {
    expect(isRangeValueValid("price", "99.5")).toBe(true)
    expect(isRangeValueValid("price", "99.99")).toBe(true)
    expect(isRangeValueValid("price", "99.999")).toBe(false)
    expect(isRangeValueValid("duration", "1.5")).toBe(true)
  })

  it("takes only whole numbers for capacity", () => {
    expect(isRangeValueValid("capacity", "12")).toBe(true)
    expect(isRangeValueValid("capacity", 12)).toBe(true)
    expect(isRangeValueValid("capacity", "12.5")).toBe(false)
  })

  it("refuses negative numbers and text", () => {
    expect(isRangeValueValid("price", "-1")).toBe(false)
    expect(isRangeValueValid("duration", "abc")).toBe(false)
  })

  it("keeps to the limit the server takes", () => {
    expect(isRangeValueValid("capacity", String(RANGE_LIMITS.capacity.max))).toBe(true)
    expect(isRangeValueValid("capacity", String(RANGE_LIMITS.capacity.max + 1))).toBe(false)
    expect(isRangeValueValid("duration", String(RANGE_LIMITS.duration.max + 1))).toBe(false)
    expect(isRangeValueValid("price", "100000000")).toBe(false)
  })
})

describe("filterDraftErrors", () => {
  it("finds nothing wrong with the empty filters", () => {
    expect(filterDraftErrors(EMPTY_FILTERS)).toEqual({
      isDateReversed: false,
      isNumberReversed: false,
      isNumberInvalid: false,
      hasErrors: false,
    })
  })

  it("finds a date range that ends before it starts", () => {
    const errors = filterDraftErrors({
      ...EMPTY_FILTERS,
      dateFrom: "2026-12-20",
      dateTo: "2026-12-10",
    })
    expect(errors.isDateReversed).toBe(true)
    expect(errors.hasErrors).toBe(true)
  })

  it("finds a reversed number range in any of the three ranges", () => {
    expect(filterDraftErrors({ ...EMPTY_FILTERS, priceFrom: "300", priceTo: "100" })).toMatchObject(
      { isNumberReversed: true, hasErrors: true },
    )
    expect(filterDraftErrors({ ...EMPTY_FILTERS, hoursFrom: "4", hoursTo: "2" })).toMatchObject({
      isNumberReversed: true,
    })
    expect(
      filterDraftErrors({ ...EMPTY_FILTERS, capacityFrom: "13", capacityTo: "7" }),
    ).toMatchObject({ isNumberReversed: true })
  })

  it("finds a value the server would refuse", () => {
    expect(filterDraftErrors({ ...EMPTY_FILTERS, capacityTo: "501" })).toMatchObject({
      isNumberInvalid: true,
      isNumberReversed: false,
      hasErrors: true,
    })
  })
})
