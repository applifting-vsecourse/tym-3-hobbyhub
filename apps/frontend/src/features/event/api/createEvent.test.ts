import { describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"

import { createEvent, EventLimitError } from "@/features/event/api/createEvent"

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { post } }))

const refuseWith = (error: Error) => post.mockReturnValue({ json: () => Promise.reject(error) })
const input = {} as Parameters<typeof createEvent>[0]

describe("createEvent", () => {
  it("tells the limit without premium apart from a failure", async () => {
    refuseWith(apiRefusal(["EVENT_LIMIT_REACHED"], { details: { limit: 3 } }))

    const error = await createEvent(input).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(EventLimitError)
    expect(error).toMatchObject({ limit: 3 })
  })

  it("lets any other failure through", async () => {
    const failure = apiRefusal(["ACTIVITY_NOT_AVAILABLE"])
    refuseWith(failure)

    await expect(createEvent(input)).rejects.toBe(failure)
  })
})
