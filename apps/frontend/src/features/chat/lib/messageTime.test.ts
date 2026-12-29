import { describe, expect, it } from "vitest"

import { messageTime } from "@/features/chat/lib/messageTime"

describe("messageTime", () => {
  const now = new Date(2026, 11, 20, 18, 0)

  it("gives just the time today", () => {
    expect(messageTime(new Date(2026, 11, 20, 9, 5), "cs", now)).toBe("9:05")
  })

  it("adds the day earlier this year", () => {
    expect(messageTime(new Date(2026, 4, 3, 9, 5), "cs", now)).toMatch(/3\. ?5\..*9:05/)
  })

  it("gives the full date before this year", () => {
    expect(messageTime(new Date(2025, 4, 3, 9, 5), "cs", now)).toMatch(/2025|25/)
  })
})
