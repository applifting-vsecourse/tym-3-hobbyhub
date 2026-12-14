import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { HTTPError } from "@/lib/api-client"
import { apiErrorBody } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import type { MyGroupInvitation } from "@/features/group/api/groupInvitation"
import { GroupInvitationPanel } from "@/features/group/components/detail/GroupInvitationPanel"

const { acceptGroupInvitation, declineGroupInvitation, toast } = vi.hoisted(() => ({
  acceptGroupInvitation: vi.fn(),
  declineGroupInvitation: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock("@/features/group/api/groupInvitation", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  acceptGroupInvitation,
  declineGroupInvitation,
}))
vi.mock("sonner", () => ({ toast }))

const refusedWith = (violation: string) =>
  Object.assign(Object.create(HTTPError.prototype) as HTTPError, {
    response: new Response(null, { status: 400 }),
    data: apiErrorBody([violation]),
  })

const renderPanel = (invitation: MyGroupInvitation | null, invite?: string) =>
  renderWithRouter(
    <QueryClientProvider client={new QueryClient()}>
      <GroupInvitationPanel
        groupId="g1"
        invite={invite}
        invitation={invitation}
        from="%2Fgroups%2Fg1%3Finvite%3Dtok"
      />
    </QueryClientProvider>,
  )

describe("GroupInvitationPanel", () => {
  beforeEach(() => {
    acceptGroupInvitation.mockReset().mockResolvedValue(undefined)
    declineGroupInvitation.mockReset().mockResolvedValue(undefined)
    toast.success.mockReset()
    toast.error.mockReset()
  })

  it("holds its place while the invitation is on its way", async () => {
    await renderWithRouter(
      <QueryClientProvider client={new QueryClient()}>
        <GroupInvitationPanel
          groupId="g1"
          invite="tok"
          invitation={null}
          from="%2Fgroups%2Fg1%3Finvite%3Dtok"
          isLoading
        />
      </QueryClientProvider>,
    )

    expect(screen.getByRole("status", { name: "Načítám pozvánku" })).toBeVisible()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("accepts the invitation of the link", async () => {
    const user = userEvent.setup()
    await renderPanel({ state: "VALID", expiresAt: new Date(2030, 0, 8) }, "tok")

    expect(screen.getByText(/platí do 8\. 1\./)).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Přijmout pozvánku" }))

    await waitFor(() => expect(acceptGroupInvitation).toHaveBeenCalledWith("g1", "tok"))
    expect(toast.success).toHaveBeenCalledWith("Vítejte! Jste členem skupiny.")
  })

  it("declines it", async () => {
    const user = userEvent.setup()
    await renderPanel({ state: "VALID", expiresAt: new Date(2030, 0, 8) })

    await user.click(screen.getByRole("button", { name: "Odmítnout" }))

    await waitFor(() => expect(declineGroupInvitation).toHaveBeenCalledWith("g1", undefined))
  })

  it("says why the server refused", async () => {
    acceptGroupInvitation.mockRejectedValue(refusedWith("INVALID"))
    const user = userEvent.setup()
    await renderPanel({ state: "VALID", expiresAt: new Date(2030, 0, 8) }, "tok")

    await user.click(screen.getByRole("button", { name: "Přijmout pozvánku" }))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Pozvánka už neplatí."))
  })

  it("waits for a verified e-mail before accepting", async () => {
    await renderPanel({ state: "EMAIL_NOT_VERIFIED", expiresAt: new Date(2030, 0, 8) })

    expect(screen.getByRole("button", { name: "Přijmout pozvánku" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Odmítnout" })).toBeEnabled()
    expect(screen.getByText(/až ověříte svůj e-mail/)).toBeVisible()
  })

  it.each([
    ["INVALID", /už neplatí/],
    ["NOT_FOR_YOU", /určená někomu jinému/],
  ] as const)("explains a %s link and offers nothing to click", async (state, text) => {
    await renderPanel({ state, expiresAt: null }, "tok")

    expect(screen.getByText(text)).toBeVisible()
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("sends a visitor to sign up or in, and back", async () => {
    await renderPanel(null, "tok")

    expect(screen.getByRole("link", { name: "Zaregistrovat se" })).toHaveAttribute(
      "href",
      expect.stringContaining("from=%252Fgroups%252Fg1%253Finvite%253Dtok"),
    )
    expect(screen.getByRole("link", { name: "Přihlásit se" })).toBeVisible()
  })
})
