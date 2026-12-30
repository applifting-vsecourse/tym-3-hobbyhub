const DAY_MS = 24 * 60 * 60 * 1000

// UTC of the local date: a change to daylight saving time makes no day shorter.
const calendarDay = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS

/** How many days ahead `date` is on the calendar: 0 today, 1 tomorrow. */
export const calendarDaysUntil = (date: Date, now: Date) => calendarDay(date) - calendarDay(now)
