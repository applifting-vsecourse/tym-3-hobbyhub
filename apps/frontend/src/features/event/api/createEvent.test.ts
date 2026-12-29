import { describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"

import { createEvent, EventLimitError } from "@/features/event/api/createEvent"

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { post } }))

const refuseWith = (error: Error) => post.mockReturnValue({ json: () => Promise.reject(error) })
const input = {} as Parameters<typeof createEvent>[0]

describe("createEvent", () => {
  it("tells the limit without premium apart from a failure, with the events that fill it", async () => {
    const startAt = "2030-01-02T18:00:00.000Z"
    const details = { limit: 3, events: [{ id: "e2", title: "Tenis", startAt }] }
    refuseWith(apiRefusal(["EVENT_LIMIT_REACHED"], { details }))

    const error = await createEvent(input).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(EventLimitError)
    expect(error).toMatchObject({
      limit: 3,
      events: [{ id: "e2", title: "Tenis", startAt: new Date(startAt) }],
    })
  })

  it("lets any other failure through", async () => {
    const failure = apiRefusal(["ACTIVITY_NOT_AVAILABLE"])
    refuseWith(failure)

    await expect(createEvent(input)).rejects.toBe(failure)
  })
})
