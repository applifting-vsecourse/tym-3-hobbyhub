import { dayNameOf, defaultDayOf, hostDayOf, introDaysOf } from "@/features/landing/lib/landingWeek"
import { aDay, WEEK } from "@/features/landing/test/landingFixtures"

const TODAY = "2026-12-15"
const dates = (days: { date: string }[]) => days.map((day) => day.date)
const dayOf = (date: string) => WEEK.find((day) => day.date === date)!

describe("dayNameOf", () => {
  it("calls today today and the rest by their weekday", () => {
    expect(dayNameOf(TODAY, TODAY)).toBe("today")
    expect(dayNameOf("2026-12-17", TODAY)).toBe("thursday")
    expect(dayNameOf("2026-12-20", TODAY)).toBe("sunday")
  })
})

describe("defaultDayOf", () => {
  it("opens on the busiest day, the earliest of equals", () => {
    expect(defaultDayOf(WEEK)?.date).toBe("2026-12-17")
    expect(defaultDayOf([aDay("2026-12-15", 1), aDay("2026-12-16", 1)])?.date).toBe("2026-12-15")
  })

  it("opens on today when nobody hosts all week, and on nothing before the week is here", () => {
    expect(defaultDayOf([aDay("2026-12-15", 0), aDay("2026-12-16", 0)])?.date).toBe("2026-12-15")
    expect(defaultDayOf([])).toBeUndefined()
  })
})

describe("introDaysOf", () => {
  it("goes through an empty day and today", () => {
    expect(dates(introDaysOf(WEEK, dayOf("2026-12-17"), TODAY))).toEqual(["2026-12-18", TODAY])
  })

  it("takes another day when none is empty", () => {
    const days = [aDay(TODAY, 1), aDay("2026-12-16", 3), aDay("2026-12-17", 1)]
    expect(dates(introDaysOf(days, days[1]!, TODAY))).toEqual(["2026-12-17", TODAY])
  })
})

describe("hostDayOf", () => {
  it("is the picked day when it is empty, else the first empty one", () => {
    expect(hostDayOf(WEEK, dayOf("2026-12-21")).date).toBe("2026-12-21")
    expect(hostDayOf(WEEK, dayOf("2026-12-17")).date).toBe("2026-12-18")
  })

  it("stays on the picked day in a full week", () => {
    const days = [aDay(TODAY, 1), aDay("2026-12-16", 3)]
    expect(hostDayOf(days, days[1]!).date).toBe("2026-12-16")
  })
})
