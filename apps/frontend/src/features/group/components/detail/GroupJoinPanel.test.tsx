import { render, screen } from "@testing-library/react"

import { GroupJoinPanel } from "@/features/group/components/detail/GroupJoinPanel"
import type { GroupMembershipState } from "@/features/group/hooks/useGroupMembershipState"

const { useGroupInvitation } = vi.hoisted(() => ({ useGroupInvitation: vi.fn() }))
vi.mock("@/features/group/hooks/useGroupInvitation", () => ({ useGroupInvitation }))
// The two panels have tests of their own; here only which one shows.
vi.mock("@/features/group/components/detail/GroupInvitationPanel", () => ({
  GroupInvitationPanel: ({ isLoading }: { isLoading?: boolean }) => (
    <p>{isLoading ? "invitation loading" : "invitation"}</p>
  ),
}))
vi.mock("@/features/group/components/detail/GroupMembershipPanel", () => ({
  GroupMembershipPanel: () => <p>membership</p>,
}))

const invitationState = (overrides: object = {}) => ({
  invitation: undefined,
  isLoading: false,
  isAnswering: false,
  isUnusable: false,
  ...overrides,
})

const renderPanel = () =>
  render(
    <GroupJoinPanel
      groupId="g1"
      group={{ name: "Florbal", approvalMode: "APPROVAL" }}
      session={{ userId: "u1", isPending: false }}
      membership={{ view: "canRequest" } as GroupMembershipState}
      invite="tok"
      from="%2Fgroups%2Fg1"
      onRequest={vi.fn()}
      onWithdraw={vi.fn()}
    />,
  )

describe("GroupJoinPanel", () => {
  it("holds the place of the panel while the invitation loads", () => {
    useGroupInvitation.mockReturnValue(invitationState({ isLoading: true }))
    renderPanel()

    expect(screen.getByText("invitation loading")).toBeVisible()
    expect(screen.queryByText("membership")).not.toBeInTheDocument()
  })

  it("shows the invitation to answer instead of the membership panel", () => {
    useGroupInvitation.mockReturnValue(
      invitationState({ isAnswering: true, invitation: { state: "VALID", expiresAt: null } }),
    )
    renderPanel()

    expect(screen.getByText("invitation")).toBeVisible()
    expect(screen.queryByText("membership")).not.toBeInTheDocument()
  })

  it("shows a spent invitation above the usual way in", () => {
    useGroupInvitation.mockReturnValue(
      invitationState({ isUnusable: true, invitation: { state: "INVALID", expiresAt: null } }),
    )
    renderPanel()

    expect(screen.getByText("invitation")).toBeVisible()
    expect(screen.getByText("membership")).toBeVisible()
  })

  it("shows only the membership panel without an invitation", () => {
    useGroupInvitation.mockReturnValue(invitationState())
    renderPanel()

    expect(screen.getByText("membership")).toBeVisible()
    expect(screen.queryByText(/invitation/)).not.toBeInTheDocument()
  })
})
