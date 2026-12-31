import { beforeEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"

import { announceHeadStartSeat, mayHeadStartRun } from "./headStartSeat"

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock("sonner", () => ({ toast }))

const NOW = new Date(2027, 0, 5, 12, 0)
const inMinutes = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000)

beforeEach(() => {
  toast.mockReset()
})

describe("announceHeadStartSeat", () => {
  it.each([
    [9, "Ostatní by se o něm dozvěděli až za 9 minut."],
    [2.5, "Ostatní by se o něm dozvěděli až za 3 minuty."],
    [0.5, "Ostatní by se o něm dozvěděli až za 1 minutu."],
  ])("says how much sooner the member was, %d minutes before the others", (left, text) => {
    announceHeadStartSeat(i18n.t, inMinutes(left), NOW)

    expect(toast).toHaveBeenCalledWith(
      "Místo je vaše",
      expect.objectContaining({ description: text }),
    )
  })

  it.each([
    ["once the others have heard", inMinutes(-1)],
    ["at that very moment", NOW],
    ["to someone who had no head start", null],
    ["while it is not known", undefined],
  ])("says nothing %s", (_when, until) => {
    announceHeadStartSeat(i18n.t, until, NOW)

    expect(toast).not.toHaveBeenCalled()
  })
})

describe("mayHeadStartRun", () => {
  it.each([
    ["runs", { isEnabled: true, data: { headStartUntil: inMinutes(9) } }, true],
    ["does not run", { isEnabled: true, data: { headStartUntil: null } }, false],
    // Still loading, or it failed: the introduction would flash beside it.
    ["is not known", { isEnabled: true, data: undefined }, true],
    ["is not asked for: a private event, a visitor", { isEnabled: false, data: undefined }, false],
  ])("a head start that %s", (_name, query, isPossible) => {
    expect(mayHeadStartRun(query)).toBe(isPossible)
  })
})
