import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { HTTPError } from "@/lib/api-client"
import { apiErrorBody } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { InviteToGroupSheet } from "@/features/group/components/detail/InviteToGroupSheet"

const { inviteToGroup, toast } = vi.hoisted(() => ({
  inviteToGroup: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock("@/features/group/api/groupInvitation", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  inviteToGroup,
}))
vi.mock("sonner", () => ({ toast }))

// jsdom has no matchMedia; pretend to be a desktop so the sheet renders as a dialog.
beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

const refusedWith = (violation: string) =>
  Object.assign(Object.create(HTTPError.prototype) as HTTPError, {
    response: new Response(null, { status: 400 }),
    data: apiErrorBody([violation]),
  })

// The page brings the search; here one person is always found.
const renderSheet = () =>
  renderWithRouter(
    <QueryClientProvider client={new QueryClient()}>
      <InviteToGroupSheet
        groupId="g1"
        isOpen
        onOpenChange={vi.fn()}
        peopleSearch={({ renderAction }) => (
          <div>Petr {renderAction({ id: "u2", name: "Petr" })}</div>
        )}
      />
    </QueryClientProvider>,
  )

describe("InviteToGroupSheet", () => {
  beforeEach(() => {
    inviteToGroup.mockReset().mockResolvedValue(undefined)
    toast.success.mockReset()
    toast.error.mockReset()
  })

  it("invites a person found in the search, by id", async () => {
    const user = userEvent.setup()
    await renderSheet()

    await user.click(screen.getByRole("button", { name: "Pozvat Petr" }))

    await waitFor(() => expect(inviteToGroup).toHaveBeenCalledWith("g1", { userId: "u2" }))
    expect(await screen.findByText("Pozváno")).toBeVisible()
    expect(toast.success).toHaveBeenCalledWith("Pozvánka pro Petr je na cestě.")
  })

  it("invites an address typed in", async () => {
    const user = userEvent.setup()
    await renderSheet()

    await user.type(screen.getByLabelText("E-mail"), " nova@example.com ")
    await user.click(screen.getByRole("button", { name: "Poslat pozvánku" }))

    await waitFor(() =>
      expect(inviteToGroup).toHaveBeenCalledWith("g1", { email: "nova@example.com" }),
    )
  })

  it("checks the address before sending", async () => {
    const user = userEvent.setup()
    await renderSheet()

    await user.type(screen.getByLabelText("E-mail"), "nova")
    await user.click(screen.getByRole("button", { name: "Poslat pozvánku" }))

    expect(await screen.findByText("Zadejte platný e-mail.")).toBeVisible()
    expect(inviteToGroup).not.toHaveBeenCalled()
  })

  it.each([
    ["IS_MEMBER", "Už je členem skupiny."],
    ["BLOCKED", "Tohoto člověka nelze pozvat."],
    ["DAILY_LIMIT", "Denní limit pozvánek je vyčerpán, zkuste to zítra."],
  ])("says why the server refused %s", async (violation, message) => {
    inviteToGroup.mockRejectedValue(refusedWith(violation))
    const user = userEvent.setup()
    await renderSheet()

    await user.type(screen.getByLabelText("E-mail"), "petr@example.com")
    await user.click(screen.getByRole("button", { name: "Poslat pozvánku" }))

    expect(await screen.findByText(message)).toBeVisible()
  })
})
