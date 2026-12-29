import { describe, expect, it } from "vitest"

import { reactionsByKind } from "@/features/chat/lib/messageReactions"

describe("reactionsByKind", () => {
  it("puts the same reactions together, in the order of the offer", () => {
    expect(
      reactionsByKind([
        { userId: "me", reaction: "SAD" },
        { userId: "libor", reaction: "THUMBS_UP" },
      ]).map(({ key }) => key),
    ).toEqual(["THUMBS_UP", "SAD"])
    expect(
      reactionsByKind([
        { userId: "me", reaction: "HEART" },
        { userId: "libor", reaction: "HEART" },
      ]),
    ).toEqual([{ key: "HEART", emoji: "❤️", userIds: ["me", "libor"] }])
  })

  it("leaves out a reaction no longer on offer", () => {
    expect(reactionsByKind([{ userId: "me", reaction: "RETIRED" }])).toEqual([])
  })
})
