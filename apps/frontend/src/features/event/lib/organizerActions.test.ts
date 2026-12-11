import { describe, expect, it } from "vitest"

import { organizerActionsOf } from "@/features/event/lib/organizerActions"

const NOW = new Date("2026-12-11T10:00:00Z")
const event = (
  overrides: Partial<{
    status: "PUBLISHED" | "CANCELLED" | "FINISHED"
    startAt: Date
    hiddenReason: string | null
  }> = {},
) => ({
  status: "PUBLISHED" as const,
  startAt: new Date("2026-12-12T10:00:00Z"),
  hiddenReason: null,
  ...overrides,
})
const access = (role: "main" | "co" | "none", overrides: Parameters<typeof event>[0] = {}) =>
  organizerActionsOf({
    event: event(overrides),
    isMainOrganizer: role === "main",
    isOrganizer: role !== "none",
    now: NOW,
  })

describe("organizerActionsOf", () => {
  it("lets the main organizer edit and cancel", () => {
    expect(access("main")).toEqual({ isShown: true, canEdit: true, canCancel: true })
  })

  // ADR-0005: a co-organizer edits, but only the main organizer cancels.
  it("lets a co-organizer edit but not cancel", () => {
    expect(access("co")).toEqual({ isShown: true, canEdit: true, canCancel: false })
  })

  it("gives someone who does not organize it nothing", () => {
    expect(access("none")).toEqual({ isShown: false, canEdit: false, canCancel: false })
  })

  // #239: a hidden event can only be cancelled, so a co-organizer has nothing.
  it("lets nobody edit a hidden event", () => {
    expect(access("main", { hiddenReason: "Spam" })).toEqual({
      isShown: true,
      canEdit: false,
      canCancel: true,
    })
    expect(access("co", { hiddenReason: "Spam" }).isShown).toBe(false)
  })

  it.each([
    ["has started", { startAt: new Date("2026-12-11T09:00:00Z") }],
    ["is cancelled", { status: "CANCELLED" as const }],
  ])("shows nothing once the event %s", (_, overrides) => {
    expect(access("main", overrides).isShown).toBe(false)
    expect(access("co", overrides).isShown).toBe(false)
  })

  it("shows nothing before the event is loaded", () => {
    expect(
      organizerActionsOf({ event: undefined, isMainOrganizer: true, isOrganizer: true }).isShown,
    ).toBe(false)
  })
})
