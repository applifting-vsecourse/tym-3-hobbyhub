import type { LandingDay } from "@/features/landing/api/landingSchemas"

/** Where the hero's button leads. */
export const WEEK_ID = "tyden"

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const

/** The key of a day's names in `landing.days`; today goes by "dnes", not by its weekday. */
export type DayName = "today" | (typeof WEEKDAYS)[number]

/** The day as a date whose parts read plainly; noon, so no time zone moves it. */
export const dateOfDay = (day: string) => new Date(`${day}T12:00:00`)

export const dayNameOf = (day: string, today: string): DayName =>
  day === today ? "today" : (WEEKDAYS[dateOfDay(day).getDay()] ?? "today")

const isEmpty = (day: LandingDay) => day.eventCount === 0

/** The day the page opens on: the one with the most events, the earliest of equals. */
export const defaultDayOf = (days: readonly LandingDay[]): LandingDay | undefined =>
  days.reduce<LandingDay | undefined>(
    (best, day) => (best && best.eventCount >= day.eventCount ? best : day),
    undefined,
  )

/**
 * The days the title turns through before it settles on `selected`: one nobody
 * hosts on (else any other), then today.
 */
export const introDaysOf = (
  days: readonly LandingDay[],
  selected: LandingDay,
  today: string,
): LandingDay[] => {
  const others = days.filter((day) => day !== selected && day.date !== today)
  return [others.find(isEmpty) ?? others.at(-1), days.find((day) => day.date === today)].filter(
    (day) => day !== undefined,
  )
}

/** The day to invite the visitor to host on: the selected one when it is empty, else the first empty one. */
export const hostDayOf = (days: readonly LandingDay[], selected: LandingDay): LandingDay =>
  isEmpty(selected) ? selected : (days.find(isEmpty) ?? selected)
