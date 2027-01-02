import type { PastEvent, UpcomingEvent } from "@/features/event/api/myEventsSchemas"

/**
 * The one way out of an application: withdrawing a request the organizer has
 * not decided, or cancelling a seat.
 */
export type ApplicationAction = "withdraw" | "cancel"

/**
 * The event the person is off to next, and the rest. Only one they have a seat
 * on or organize: what still waits for an answer may never happen for them.
 */
export function splitNextEvent(upcoming: UpcomingEvent[]): {
  next: UpcomingEvent | null
  others: UpcomingEvent[]
} {
  const next = upcoming.find(({ status }) => status === "HOST" || status === "APPROVED") ?? null
  return { next, others: upcoming.filter((item) => item !== next) }
}

/** Only while the event has not started: after that the server would refuse both. */
export function applicationActionOf(
  { status, event }: Pick<UpcomingEvent, "status" | "event">,
  now: Date,
): ApplicationAction | null {
  if (event.startAt <= now) return null
  if (status === "PENDING") return "withdraw"
  if (status === "APPROVED") return "cancel"
  return null
}

const MINUTE_MS = 60_000

/** How long until the start, in words: "za 3 hodiny", "zítra", "za 6 dní". */
export function timeUntil(startAt: Date, now: Date, locale: string): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  const minutes = Math.max(1, Math.round((startAt.getTime() - now.getTime()) / MINUTE_MS))
  if (minutes < 60) return format.format(minutes, "minute")
  const hours = Math.round(minutes / 60)
  if (hours < 24) return format.format(hours, "hour")
  // By the calendar, not by 24 hours: an event the day after tomorrow in the
  // morning is two days away, also in the evening.
  const midnight = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return format.format((midnight(startAt) - midnight(now)) / (24 * 60 * MINUTE_MS), "day")
}

/** Something about the past event the person may still rate. */
export const isToRate = ({ canRateOrganizer, participantsToRate }: PastEvent) =>
  canRateOrganizer || participantsToRate > 0

/** The history month by month, in the order it came: latest first. */
export function byMonth(events: PastEvent[]): { key: string; month: Date; events: PastEvent[] }[] {
  const months = new Map<string, { key: string; month: Date; events: PastEvent[] }>()
  for (const item of events) {
    const { startAt } = item.event
    const key = `${startAt.getFullYear()}-${startAt.getMonth() + 1}`
    const group = months.get(key) ?? {
      key,
      month: new Date(startAt.getFullYear(), startAt.getMonth(), 1),
      events: [],
    }
    group.events.push(item)
    months.set(key, group)
  }
  return [...months.values()]
}
