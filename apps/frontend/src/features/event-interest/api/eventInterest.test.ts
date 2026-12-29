import { beforeEach, describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"

import {
  watchFreeSpot,
  WatchLimitError,
  WatchRefusedError,
} from "@/features/event-interest/api/eventInterest"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { put } }))

const refuseWith = (error: Error) => put.mockReturnValue({ json: () => Promise.reject(error) })

describe("watchFreeSpot", () => {
  beforeEach(() => {
    put.mockReset()
  })

  it("asks to swap the watched event only when one is given", async () => {
    const state = { isSaved: true, violations: [], isWatching: true, watchViolations: [] }
    put.mockReturnValue({ json: () => Promise.resolve(state) })

    await watchFreeSpot("e1")
    await watchFreeSpot("e1", "e2")

    expect(put.mock.calls).toEqual([
      ["events/e1/interest/watch", { searchParams: undefined }],
      ["events/e1/interest/watch", { searchParams: { insteadOf: "e2" } }],
    ])
  })

  it("names what the person watches at the limit", async () => {
    const startAt = "2030-01-02T18:00:00.000Z"
    const watched = [{ id: "e2", title: "Páteční basketbal", startAt }]
    refuseWith(apiRefusal(["WATCH_LIMIT_REACHED"], { details: { limit: 1, watched } }))

    const error = await watchFreeSpot("e1").catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(WatchLimitError)
    expect((error as WatchLimitError).watched).toEqual([
      { id: "e2", title: "Páteční basketbal", startAt: new Date(startAt) },
    ])
  })

  it("passes the rules of the event on", async () => {
    refuseWith(apiRefusal(["EVENT_NOT_FULL"]))

    await expect(watchFreeSpot("e1")).rejects.toBeInstanceOf(WatchRefusedError)
  })
})
