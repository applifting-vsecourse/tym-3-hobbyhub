import type { MembershipView } from "@/features/group/hooks/useGroupMembershipState"

/**
 * #296, ADR-0045: whether the group's page, opened from an invitation's link,
 * still waits to know what the invitation means. Until then the place of the
 * membership panel is held, so the request to join does not flash first.
 * A member's invitation query never runs: they do not wait for it.
 */
export const isInvitationLoading = (input: {
  hasInvite: boolean
  isSessionPending: boolean
  isSignedIn: boolean
  membershipView: MembershipView
  isInvitationPending: boolean
}): boolean =>
  input.hasInvite &&
  (input.isSessionPending ||
    (input.isSignedIn &&
      (input.membershipView === "loading" ||
        (input.membershipView !== "member" && input.isInvitationPending))))
