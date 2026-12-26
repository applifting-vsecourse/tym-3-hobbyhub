import type { Landing, LandingDay, LandingEvent } from "@/features/landing/api/landingSchemas"

export const anEvent = (id: string, override: Partial<LandingEvent> = {}): LandingEvent => ({
  id,
  title: `Akce ${id}`,
  imageUrl: null,
  startAt: new Date("2026-12-17T17:30:00Z"),
  venueType: "PLACE",
  placeName: "Hala Žižkov",
  district: "Praha 3",
  city: "Praha",
  level: "Začátečníci",
  activity: { icon: "florbal" },
  minParticipants: 6,
  maxParticipants: 10,
  takenCount: 3,
  organizerName: "Marek",
  isPromoted: false,
  isTopped: false,
  viewerState: null,
  ...override,
})

/** A day with `count` events, of which the page gets at most three. */
export const aDay = (date: string, count: number): LandingDay => ({
  date,
  eventCount: count,
  events: Array.from({ length: Math.min(count, 3) }, (_, index) => anEvent(`${date}-${index}`)),
})

/** Tuesday 15 to Monday 21 December 2026: the most on Thursday, nobody on Friday and Monday. */
export const WEEK = [
  aDay("2026-12-15", 2),
  aDay("2026-12-16", 1),
  aDay("2026-12-17", 3),
  aDay("2026-12-18", 0),
  aDay("2026-12-19", 2),
  aDay("2026-12-20", 1),
  aDay("2026-12-21", 0),
]

export const aLanding = (override: Partial<Landing> = {}): Landing => ({
  week: { status: "ok", days: WEEK },
  top: { status: "ok", events: [anEvent("top")] },
  near: {
    status: "ok",
    events: [anEvent("near")],
    place: { mode: "city", radiusKm: null, city: "Praha", latitude: null, longitude: null },
  },
  cities: [
    { city: "Praha", eventCount: 12 },
    { city: "Brno", eventCount: 4 },
  ],
  ...override,
})
