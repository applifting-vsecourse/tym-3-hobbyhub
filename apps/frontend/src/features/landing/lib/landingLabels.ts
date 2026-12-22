import type { TFunction } from "i18next"

import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { freeCount, missingCount } from "@/components/hobbyhub/seats/capacity"

import type { LandingEvent } from "@/features/landing/api/landingSchemas"

// The few labels of the landing cards. They read like the event list's
// (`features/event/lib/eventLabels.ts`), which a feature cannot import.

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

/** "čtvrtek" → "Čtvrtek": Czech writes days in lower case, a heading starts with a capital. */
export const capitalized = (text: string, locale: string) =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)

/** The day alone, short: "Dnes", "Zítra", then "čt 29. 10.". */
export function landingDay(t: TFunction, startAt: Date, now: Date, locale: string): string {
  if (isSameDay(startAt, now)) return t("events.day.today")
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (isSameDay(startAt, tomorrow)) return t("events.day.tomorrow")
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  }).format(startAt)
}

/** Start time: "19:00". */
export function landingTime(startAt: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(startAt)
}

/** The day in full: "Čtvrtek 17. prosince". */
export function landingDate(date: Date, locale: string): string {
  return capitalized(
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(
      date,
    ),
    locale,
  )
}

/** Approximate place: "Online", or "ZŠ Kobylisy, Praha 8"; a hidden address stays vague. */
export function landingPlace(
  t: TFunction,
  event: Pick<LandingEvent, "venueType" | "placeName" | "district" | "city">,
): string {
  return event.venueType === "ONLINE"
    ? t("events.online")
    : [event.placeName, event.district ?? event.city].filter(Boolean).join(", ")
}

/** The line under an event of the week: "Hala Žižkov · začátečníci · pořádá Marek". */
export function landingDetails(t: TFunction, event: LandingEvent, locale: string): string {
  return [
    landingPlace(t, event),
    event.level?.toLocaleLowerCase(locale),
    t("landing.week.organizer", { name: event.organizerName }),
  ]
    .filter(Boolean)
    .join(" · ")
}

/**
 * Who an event of the week still needs: the visitor alone, the people missing
 * for it to happen, or, once it does, how many more fit in.
 */
export function landingSeats(
  t: TFunction,
  {
    takenCount: taken,
    minParticipants: min,
    maxParticipants: max,
  }: Pick<LandingEvent, "takenCount" | "minParticipants" | "maxParticipants">,
): string {
  const free = freeCount({ taken, max })
  if (free === 1) return t("hobbyhub.capacity.freeLast")
  const missing = missingCount({ taken, min })
  return missing > 0
    ? t("landing.week.missing", { count: missing })
    : t("hobbyhub.capacity.free", { count: free })
}

/** What every landing card shows of an event. */
export const landingCardOf = (event: LandingEvent) => ({
  title: event.title,
  activity: event.activity.icon,
  taken: event.takenCount,
  min: event.minParticipants,
  max: event.maxParticipants,
  viewerState: event.viewerState,
  isPromoted: event.isPromoted || event.isTopped,
  // The title next to it says what the photo shows.
  photo: eventPhotoOf(event.imageUrl),
})
