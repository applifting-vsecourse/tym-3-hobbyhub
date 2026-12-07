import { isInvitationLoading } from "@/features/group/lib/invitationLoading"

const waiting = {
  hasInvite: true,
  isSessionPending: false,
  isSignedIn: true,
  membershipView: "canRequest" as const,
  isInvitationPending: true,
}

describe("isInvitationLoading", () => {
  it("waits for the invitation of the link", () => {
    expect(isInvitationLoading(waiting)).toBe(true)
    expect(isInvitationLoading({ ...waiting, isInvitationPending: false })).toBe(false)
  })

  it("waits for the session and for the membership first", () => {
    expect(isInvitationLoading({ ...waiting, isSessionPending: true, isSignedIn: false })).toBe(
      true,
    )
    expect(isInvitationLoading({ ...waiting, membershipView: "loading" })).toBe(true)
  })

  it("lets a member skip the query that never runs for them", () => {
    expect(isInvitationLoading({ ...waiting, membershipView: "member" })).toBe(false)
  })

  it("never waits for a visitor once the session is known, nor without a link", () => {
    expect(isInvitationLoading({ ...waiting, isSignedIn: false, membershipView: "visitor" })).toBe(
      false,
    )
    expect(isInvitationLoading({ ...waiting, hasInvite: false })).toBe(false)
  })
})
