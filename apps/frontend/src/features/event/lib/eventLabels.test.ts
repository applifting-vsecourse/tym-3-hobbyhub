import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import {
  eventClock,
  eventDate,
  eventDay,
  eventHost,
  eventMeta,
  eventPlaceAndLevel,
  eventPrice,
  eventTime,
  eventWhen,
} from "@/features/event/lib/eventLabels"

const t = i18n.t.bind(i18n)

const event = (overrides: Partial<EventListItem> = {}): EventListItem => ({
  id: "e1",
  title: "Čtvrteční florbal",
  imageUrl: null,
  startAt: new Date(2026, 9, 22, 19, 0),
  endAt: new Date(2026, 9, 22, 21, 0),
  venueType: "PLACE",
  isAddressPublic: true,
  placeName: "ZŠ Kobylisy",
  district: "Praha 8",
  city: "Praha",
  level: "Pokročilí",
  latitude: 50.1297,
  longitude: 14.4421,
  approximateRadiusM: null,
  distanceKm: null,
  activity: { id: "a1", name: "Florbal", icon: "florbal" },
  minParticipants: 8,
  maxParticipants: 10,
  takenCount: 7,
  organizerName: "Jana Nováková",
  group: null,
  contributionAmount: null,
  isPromoted: false,
  isTopped: false,
  ...overrides,
})

describe("eventDay and eventTime", () => {
  const now = new Date(2026, 9, 22, 8, 0)

  it("says today and tomorrow in words", () => {
    expect(eventDay(t, new Date(2026, 9, 22, 19, 0), now, "cs")).toBe("Dnes")
    expect(eventDay(t, new Date(2026, 9, 23, 10, 0), now, "cs")).toBe("Zítra")
  })

  it("gives weekday and date further ahead", () => {
    expect(eventDay(t, new Date(2026, 9, 29, 18, 30), now, "cs")).toBe("čtvrtek 29. října")
  })

  it("formats the start time", () => {
    expect(eventTime(new Date(2026, 9, 29, 18, 30), "cs")).toBe("18:30")
  })
})

describe("eventDate and eventClock", () => {
  const now = new Date(2026, 9, 22, 8, 0)

  it("leads with today or tomorrow in words and only the time under it", () => {
    expect(eventDate(t, new Date(2026, 9, 22, 19, 0), now, "cs")).toBe("Dnes")
    expect(eventClock(t, new Date(2026, 9, 22, 19, 0), now, "cs")).toBe("19:00")
    expect(eventDate(t, new Date(2026, 9, 23, 10, 0), now, "cs")).toBe("Zítra")
  })

  it("gives the date, and the weekday with the time under it, further ahead", () => {
    expect(eventDate(t, new Date(2026, 9, 29, 18, 30), now, "cs")).toBe("29. 10.")
    expect(eventClock(t, new Date(2026, 9, 29, 18, 30), now, "cs")).toBe("čt 18:30")
  })

  it("adds the year only to an event in another year", () => {
    expect(eventDate(t, new Date(2027, 0, 15, 19, 0), now, "cs")).toBe("15. 1. 2027")
  })
})

describe("eventWhen", () => {
  const now = new Date(2026, 9, 22, 8, 0)

  it("puts the time after today or tomorrow", () => {
    expect(eventWhen(t, new Date(2026, 9, 22, 19, 0), now, "cs")).toBe("Dnes 19:00")
    expect(eventWhen(t, new Date(2026, 9, 23, 10, 0), now, "cs")).toBe("Zítra 10:00")
  })

  it("uses the short day further ahead", () => {
    expect(eventWhen(t, new Date(2026, 9, 29, 18, 30), now, "cs")).toBe("čt 29. 10. 18:30")
  })
})

describe("eventPlaceAndLevel", () => {
  it("joins venue, district and level the way a sheet shows them", () => {
    expect(eventPlaceAndLevel(t, event())).toBe("ZŠ Kobylisy, Praha 8, Pokročilí")
    expect(eventPlaceAndLevel(t, event({ level: null }))).toBe("ZŠ Kobylisy, Praha 8")
  })
})

describe("eventMeta", () => {
  it("joins activity, venue, district and level", () => {
    expect(eventMeta(t, event(), "Florbal")).toBe("Florbal · ZŠ Kobylisy, Praha 8 · Pokročilí")
  })

  it("shows just the district for a private venue and falls back to the city", () => {
    expect(eventMeta(t, event({ placeName: null, level: null }), "Florbal")).toBe(
      "Florbal · Praha 8",
    )
    expect(eventMeta(t, event({ placeName: null, district: null, level: null }), "Florbal")).toBe(
      "Florbal · Praha",
    )
  })

  it("says online for an online event", () => {
    expect(
      eventMeta(
        t,
        event({ venueType: "ONLINE", placeName: null, district: null, city: null }),
        "Šachy",
      ),
    ).toBe("Šachy · Online · Pokročilí")
  })
})

describe("eventHost", () => {
  it("names the organizer, or the public group that speaks for its event", () => {
    expect(eventHost(t, event())).toBe("Pořádá Jana Nováková")
    expect(eventHost(t, event({ group: { id: "g1", name: "Florbal Kobylisy" } }))).toBe(
      "Pořádá Florbal Kobylisy",
    )
  })
})

describe("eventPrice", () => {
  it("shows the price per seat and calls an event without a contribution free", () => {
    expect(eventPrice(t, event({ contributionAmount: 150 }), "cs")).toBe("150\u00a0Kč")
    expect(eventPrice(t, event(), "cs")).toBe("Zdarma")
  })
})
