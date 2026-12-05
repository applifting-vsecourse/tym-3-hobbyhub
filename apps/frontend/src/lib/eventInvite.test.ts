import { describe, expect, it } from "vitest"

import { inviteSearchSchema, withInvite } from "@/lib/eventInvite"

describe("the invite link in the page's address (#301)", () => {
  it("takes a token", () => {
    expect(inviteSearchSchema.parse({ invite: "aB3_-x" })).toEqual({ invite: "aB3_-x" })
  })

  it.each([undefined, "", "ž", "a b", "a\nb", "a".repeat(101), 42])("drops %j", (invite) => {
    expect(inviteSearchSchema.parse({ invite }).invite).toBeUndefined()
  })

  it("adds no header without a token", () => {
    expect(withInvite(undefined)).toEqual({})
    expect(withInvite("secret")).toEqual({ headers: { "X-Event-Invite": "secret" } })
  })
})
