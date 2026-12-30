import { describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"

import { createGroup, GroupLimitError } from "@/features/group/api/createGroup"

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { post } }))

const refuseWith = (error: Error) => post.mockReturnValue({ json: () => Promise.reject(error) })
const input = {} as Parameters<typeof createGroup>[0]

describe("createGroup", () => {
  it("tells the limit without premium apart from a failure", async () => {
    refuseWith(
      apiRefusal(["GROUP_LIMIT_REACHED"], {
        details: { limit: 1, groups: [{ id: "g1", name: "Letná" }] },
      }),
    )

    const error = await createGroup(input).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(GroupLimitError)
    expect(error).toMatchObject({ groups: [{ id: "g1", name: "Letná" }] })
  })

  it("lets any other failure through", async () => {
    const failure = apiRefusal(["ACTIVITY_NOT_AVAILABLE"])
    refuseWith(failure)

    await expect(createGroup(input)).rejects.toBe(failure)
  })
})
