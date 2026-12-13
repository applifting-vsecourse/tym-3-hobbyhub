import { useQuery } from "@tanstack/react-query"

import { myGroupInvitationQueryOptions } from "@/features/group/api/groupInvitation"
import type { MembershipView } from "@/features/group/hooks/useGroupMembershipState"
import { isInvitationLoading } from "@/features/group/lib/invitationLoading"

/**
 * #296, ADR-0048: the signed-in person's invitation to the group, from the
 * link (`invite`) or waiting for their own address (from the bell), and which
 * panel it asks for. A visitor with a link signs in or up first. The caller
 * owns the session, so this feature does not depend on the auth one.
 */
export function useGroupInvitation(
  groupId: string,
  session: { userId: string | null; isPending: boolean },
  membershipView: MembershipView,
  invite: string | undefined,
) {
  const isSignedIn = session.userId !== null
  const isMember = membershipView === "member"
  const query = useQuery({
    ...myGroupInvitationQueryOptions(groupId, session.userId ?? "", invite),
    // A member has nothing to answer; the membership is known first.
    enabled: isSignedIn && membershipView !== "loading" && !isMember,
  })
  const invitation = isSignedIn ? query.data : undefined
  const state = isMember ? undefined : invitation?.state
  return {
    invitation,
    // Until it is known, its place is held rather than showing the request
    // to join first.
    isLoading: isInvitationLoading({
      hasInvite: invite !== undefined,
      isSessionPending: session.isPending,
      isSignedIn,
      membershipView,
      isInvitationPending: query.isPending,
    }),
    isAnswering:
      (!isSignedIn && !session.isPending && invite !== undefined) ||
      state === "VALID" ||
      state === "EMAIL_NOT_VERIFIED",
    // A spent link says so; the usual way in stays open beside it.
    isUnusable: state === "INVALID" || state === "NOT_FOR_YOU",
  }
}
