import type { TFunction } from "i18next"
import { afterEach, describe, expect, it, vi } from "vitest"

import { geocodeAddress } from "@/lib/addressSuggestions"

import type { Event } from "@/features/event/api/eventSchemas"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import {
  addressKey,
  defaultValues,
  durationValuesOf,
  isPositioned,
  restoreValues,
  toInput,
  valuesOfEvent,
  withPosition,
} from "@/features/event/lib/eventFormValues"

// The geocoder is asked over the network; the tests answer for it.
vi.mock("@/lib/addressSuggestions", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  geocodeAddress: vi.fn(),
}))

const t = ((key: string) => key) as unknown as TFunction

const EVENT: Event = {
  id: "e1",
  title: "Čtvrteční florbal",
  description: "Přátelský zápas.",
  equipment: null,
  imageUrl: null,
  accessNote: "Zvonek u šaten",
  status: "PUBLISHED",
  visibility: "GROUP_ONLY",
  venueType: "PLACE",
  isAddressPublic: true,
  approvalMode: "MANUAL",
  allowsSubstitutes: true,
  maxSubstitutes: null,
  startAt: new Date(2030, 0, 15, 19, 0),
  endAt: new Date(2030, 0, 15, 20, 30),
  publishedAt: new Date(2030, 0, 1),
  createdAt: new Date(2030, 0, 1),
  minParticipants: 8,
  maxParticipants: 12,
  externalOccupiedSpots: 4,
  externalGroups: [],
  approvedCount: 6,
  occupiedSpots: 10,
  missingToMinimum: 0,
  freeSpots: 2,
  fillState: "MINIMUM_REACHED",
  contributionAmount: 80,
  contributionNote: null,
  externalChatUrl: null,
  contact: null,
  location: {
    street: "Chabařovická 4",
    city: "Praha 8",
    postalCode: "182 00",
    country: "Česko",
    placeName: "ZŠ Kobylisy",
    latitude: 50.12,
    longitude: 14.46,
  },
  activity: { id: "a-florbal", name: "Florbal", icon: "florbal" },
  organizerId: "u1",
  cancellationReason: null,
  cancellationNote: null,
}

const filled = (overrides: Partial<EventFormValues> = {}): EventFormValues => ({
  ...valuesOfEvent(EVENT),
  ...overrides,
})

afterEach(() => {
  vi.mocked(geocodeAddress).mockReset()
})

describe("durationValuesOf", () => {
  it("picks the chip of a usual length", () => {
    expect(durationValuesOf(120)).toEqual({
      durationChoice: "120",
      durationHours: "",
      durationMinutes: "",
    })
  })

  it("types any other length by hand", () => {
    expect(durationValuesOf(90)).toEqual({
      durationChoice: "custom",
      durationHours: "1",
      durationMinutes: "30",
    })
  })
})

describe("valuesOfEvent", () => {
  it("fills the form from the event", () => {
    expect(valuesOfEvent(EVENT)).toMatchObject({
      activityId: "a-florbal",
      startDate: "2030-01-15",
      startTime: "19:00",
      durationChoice: "custom",
      durationHours: "1",
      durationMinutes: "30",
      accessNote: "Zvonek u šaten",
      contributionAmount: "80",
      equipment: "",
      addressVisibility: "public",
      positionOf: "Chabařovická 4|Praha 8|182 00",
    })
  })

  it("shows a group event as public: the form only offers public and private", () => {
    expect(valuesOfEvent(EVENT).visibility).toBe("PUBLIC")
    expect(valuesOfEvent({ ...EVENT, visibility: "PRIVATE" }).visibility).toBe("PRIVATE")
  })

  it("leaves an online event without an address or position", () => {
    const values = valuesOfEvent({ ...EVENT, venueType: "ONLINE", location: null })
    expect(values).toMatchObject({ street: "", city: "", latitude: null, positionOf: "" })
  })
})

describe("isPositioned", () => {
  it("keeps a position only for the address it was found for", () => {
    expect(isPositioned(filled())).toBe(true)
    expect(isPositioned(filled({ street: "Chabařovická 6" }))).toBe(false)
    // Spaces around the parts do not make another address.
    expect(isPositioned(filled({ city: " Praha 8 " }))).toBe(true)
  })

  it("keeps a pin put by hand while the town stays", () => {
    const pinned = filled({ positionOf: "", pinTown: "praha 8" })
    expect(isPositioned(pinned)).toBe(true)
    expect(isPositioned({ ...pinned, city: "Brno" })).toBe(false)
  })
})

describe("addressKey", () => {
  it("joins the trimmed street, town and postcode", () => {
    expect(addressKey({ street: " Hlavní 1 ", city: "Brno", postalCode: "602 00" })).toBe(
      "Hlavní 1|Brno|602 00",
    )
  })
})

describe("toInput", () => {
  it("sends the end, the position and the trimmed texts", () => {
    const input = toInput(
      filled({ title: "  Florbal  ", equipment: " ", contributionAmount: "80,5" }),
    )
    expect(input).toMatchObject({
      title: "Florbal",
      equipment: undefined,
      startAt: new Date(2030, 0, 15, 19, 0).toISOString(),
      endAt: new Date(2030, 0, 15, 20, 30).toISOString(),
      contributionAmount: 80.5,
      isAddressPublic: true,
      accessNote: "Zvonek u šaten",
      location: { street: "Chabařovická 4", latitude: 50.12, longitude: 14.46 },
      externalGroups: [],
    })
  })

  it("leaves a stale position out", () => {
    const input = toInput(filled({ street: "Chabařovická 6" }))
    expect(input.location).not.toHaveProperty("latitude")
  })

  it("sends no place for an online event", () => {
    const input = toInput(filled({ venueType: "ONLINE", addressVisibility: "public" }))
    expect(input).toMatchObject({ location: undefined, isAddressPublic: false })
    expect(input.accessNote).toBeUndefined()
  })

  it("sends a chosen cover or none, never a photo already saved", () => {
    expect(toInput(filled({ imageUrl: null }))).toHaveProperty("imageUrl", null)
    expect(toInput(filled({ imageUrl: "https://cdn.example.com/e1.webp" }))).not.toHaveProperty(
      "imageUrl",
    )
  })

  it("throws without a start", () => {
    expect(() => toInput(filled({ startDate: "" }))).toThrow()
  })
})

describe("withPosition", () => {
  it("looks up an address that has no position yet", async () => {
    vi.mocked(geocodeAddress).mockResolvedValue({ latitude: 50.2, longitude: 14.5 })
    const values = filled({ street: "Chabařovická 6", latitude: null, longitude: null })

    const located = await withPosition(values, "cs")

    expect(geocodeAddress).toHaveBeenCalledWith(values, "cs")
    expect(located).toMatchObject({
      latitude: 50.2,
      longitude: 14.5,
      positionOf: "Chabařovická 6|Praha 8|182 00",
    })
  })

  it("does not look up a positioned or online event", async () => {
    await withPosition(filled(), "cs")
    await withPosition(filled({ venueType: "ONLINE", latitude: null }), "cs")
    expect(geocodeAddress).not.toHaveBeenCalled()
  })
})

describe("restoreValues", () => {
  const defaults = defaultValues(t)

  it("lays the kept fields over the defaults", () => {
    expect(restoreValues({ title: "Florbal", minParticipants: 6 }, defaults)).toEqual({
      ...defaults,
      title: "Florbal",
      minParticipants: 6,
    })
  })

  it("skips fields of another type or unknown to the form", () => {
    const restored = restoreValues(
      { title: 5, externalGroups: [], imageUrl: "cover-1", extra: "x" },
      defaults,
    )
    expect(restored).toEqual({ ...defaults, imageUrl: "cover-1" })
  })

  it("refuses what is not an object", () => {
    expect(restoreValues(null, defaults)).toBeNull()
    expect(restoreValues("draft", defaults)).toBeNull()
  })
})

describe("defaultValues", () => {
  it("starts with the day chosen on the way to the form, else with none", () => {
    expect(defaultValues(t, "2026-12-18").startDate).toBe("2026-12-18")
    expect(defaultValues(t).startDate).toBe("")
  })
})
