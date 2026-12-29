import { describe, expect, it } from "vitest"

import type { EventDetail } from "@/features/event/api/eventSchemas"
import type { MyRequestState } from "@/features/participation-request/api/participationRequestSchemas"

import { joinLabelKey, joinsAsSubstitute } from "./joinLabel"

const NOW = new Date(2030, 0, 1, 12, 0)

const event = (overrides: Partial<EventDetail> = {}) =>
  ({
    status: "PUBLISHED",
    startAt: new Date(2030, 0, 2, 19, 0),
    endAt: new Date(2030, 0, 2, 21, 0),
    takenCount: 10,
    maxParticipants: 10,
    approvalMode: "MANUAL",
    allowsSubstitutes: true,
    maxSubstitutes: null,
    substituteCount: 0,
    ...overrides,
  }) as EventDetail

describe("joinsAsSubstitute", () => {
  it("takes the server's word for the signed-in", () => {
    const myRequest = { joinsAsSubstitute: false } as MyRequestState
    expect(joinsAsSubstitute(event(), myRequest, NOW)).toBe(false)
  })

  it("reads a visitor's from the detail", () => {
    expect(joinsAsSubstitute(event(), undefined, NOW)).toBe(true)
    expect(joinsAsSubstitute(event({ takenCount: 9 }), undefined, NOW)).toBe(false)
    expect(joinsAsSubstitute(event({ allowsSubstitutes: false }), undefined, NOW)).toBe(false)
    expect(
      joinsAsSubstitute(event({ maxSubstitutes: 2, substituteCount: 2 }), undefined, NOW),
    ).toBe(false)
  })
})

describe("joinLabelKey", () => {
  it.each([
    ["MANUAL", false, "events.detail.requestToJoin"],
    ["MANUAL", true, "events.detail.requestAsSubstitute"],
    ["AUTOMATIC", false, "events.detail.join"],
    ["AUTOMATIC", true, "events.detail.joinAsSubstitute"],
  ] as const)("names asking on a %s event, as a substitute: %s", (approvalMode, willBe, key) => {
    expect(joinLabelKey(event({ approvalMode }), willBe)).toBe(key)
  })
})
