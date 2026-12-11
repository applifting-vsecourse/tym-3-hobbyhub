import type { TFunction } from "i18next"
import { describe, expect, it } from "vitest"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import {
  eventState,
  practicalFacts,
  statFigures,
} from "@/features/event/components/EventDetail/eventDetailFacts"
import { formatContribution } from "@/features/event/lib/eventDateTime"

const t = ((key: string) => key) as unknown as TFunction
const NOW = new Date(2026, 9, 22, 8, 0)

const event = (overrides: Partial<EventDetailData> = {}) =>
  ({
    status: "PUBLISHED",
    startAt: new Date(2026, 9, 22, 19, 0),
    endAt: new Date(2026, 9, 22, 20, 30),
    takenCount: 5,
    maxParticipants: 10,
    venueType: "PLACE",
    isAddressPublic: true,
    contributionAmount: null,
    contributionNote: null,
    equipment: null,
    ...overrides,
  }) as EventDetailData

describe("eventState", () => {
  it.each([
    [{}, "open"],
    [{ takenCount: 10 }, "full"],
    [{ startAt: NOW }, "started"],
    [{ endAt: new Date(2026, 9, 21) }, "finished"],
    [{ status: "FINISHED" }, "finished"],
    [{ status: "CANCELLED", takenCount: 10 }, "cancelled"],
    [{ status: "NOT_HELD" }, "notHeld"],
  ] as const)("reads %j as %s", (overrides, state) => {
    expect(eventState(event(overrides), NOW)).toBe(state)
  })
})

describe("practicalFacts", () => {
  it("lists the contribution with its note and what to bring", () => {
    const facts = practicalFacts(
      t,
      event({ contributionAmount: 80, contributionNote: "za halu", equipment: "Sálovky" }),
      "cs",
      false,
    )
    expect(facts).toEqual([
      { label: "events.detail.contribution", value: `${formatContribution(80, "cs")} · za halu` },
      { label: "events.detail.equipment", value: "Sálovky" },
    ])
  })

  it("says a hidden address waits for approval, unless the place is shown", () => {
    const hidden = event({ isAddressPublic: false })
    expect(practicalFacts(t, hidden, "cs", false)).toEqual([
      { label: "events.detail.addressLabel", value: "events.detail.address.private" },
    ])
    expect(practicalFacts(t, hidden, "cs", true)).toEqual([])
  })

  it("says an online event has a link instead", () => {
    expect(practicalFacts(t, event({ venueType: "ONLINE" }), "cs", true)).toEqual([
      { label: "events.detail.linkLabel", value: "events.detail.address.online" },
    ])
  })
})

describe("statFigures", () => {
  it("lists the median age and the genders, the unknown only when there are some", () => {
    const stats = {
      included: 4,
      total: 5,
      medianAge: 36,
      medianAgeIncluded: 4,
      gender: { male: 3, female: 1, unknown: 0 },
    }
    expect(statFigures(t, stats)).toEqual([
      { label: "events.detail.stats.medianAgeLabel", value: 36 },
      { label: "events.detail.stats.male", value: 3 },
      { label: "events.detail.stats.female", value: 1 },
    ])
    expect(statFigures(t, { ...stats, gender: { ...stats.gender, unknown: 1 } })).toHaveLength(4)
  })

  it("leaves out what the server does not send", () => {
    expect(
      statFigures(t, {
        included: 2,
        total: 2,
        medianAge: null,
        medianAgeIncluded: 0,
        gender: null,
      }),
    ).toEqual([])
  })
})
