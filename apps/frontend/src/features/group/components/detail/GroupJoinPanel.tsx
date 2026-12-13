import type { GroupApprovalMode } from "@/features/group/api/groupSchemas"
import { GroupInvitationPanel } from "@/features/group/components/detail/GroupInvitationPanel"
import { GroupMembershipPanel } from "@/features/group/components/detail/GroupMembershipPanel"
import { useGroupInvitation } from "@/features/group/hooks/useGroupInvitation"
import type { GroupMembershipState } from "@/features/group/hooks/useGroupMembershipState"

type GroupJoinPanelProps = {
  groupId: string
  group: { name: string; approvalMode: GroupApprovalMode }
  session: { userId: string | null; isPending: boolean }
  membership: GroupMembershipState
  /** The token of the link the page was opened with, if any. */
  invite: string | undefined
  /** Encoded address of this page, so signing in or up returns here. */
  from: string
  onRequest: () => void
  onWithdraw: () => void
}

/**
 * The way into the group for whoever looks at it (F-07.3): the invitation to
 * answer (#296, ADR-0048), or the membership panel, with a spent invitation
 * shown above it.
 */
export function GroupJoinPanel({
  groupId,
  group,
  session,
  membership,
  invite,
  from,
  onRequest,
  onWithdraw,
}: GroupJoinPanelProps) {
  const invitation = useGroupInvitation(groupId, session, membership.view, invite)

  if (invitation.isLoading || invitation.isAnswering) {
    return (
      <GroupInvitationPanel
        groupId={groupId}
        invite={invite}
        invitation={invitation.invitation ?? null}
        from={from}
        isLoading={invitation.isLoading}
      />
    )
  }
  return (
    <div className="flex flex-col gap-6">
      {invitation.isUnusable && invitation.invitation ? (
        <GroupInvitationPanel
          groupId={groupId}
          invite={invite}
          invitation={invitation.invitation}
          from={from}
        />
      ) : null}
      <GroupMembershipPanel
        groupId={groupId}
        membership={membership}
        groupName={group.name}
        approvalMode={group.approvalMode}
        from={from}
        onRequest={onRequest}
        onWithdraw={onWithdraw}
      />
    </div>
  )
}
