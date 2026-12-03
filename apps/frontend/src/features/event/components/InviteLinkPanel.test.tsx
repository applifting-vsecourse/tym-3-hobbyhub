import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { InviteLinkPanel } from "@/features/event/components/InviteLinkPanel"

const { get, post, del, toast } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock("@/lib/api-client", () => ({ api: { get, post, delete: del } }))
vi.mock("sonner", () => ({ toast }))

const answer = (token: string | null) => ({ json: () => Promise.resolve({ token }) })
const linkOf = (token: string) => `${window.location.origin}/events/e1?invite=${token}`

const event = {
  id: "e1",
  title: "florbal",
  startAt: new Date(2030, 9, 22, 19, 0),
  takenCount: 7,
  minParticipants: 8,
}

const renderPanel = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <InviteLinkPanel
        event={event}
        userId="u1"
      />
    </QueryClientProvider>,
  )

beforeEach(() => {
  vi.clearAllMocks()
  // jsdom has no matchMedia; a desktop renders the sheets as dialogs.
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

describe("InviteLinkPanel", () => {
  it("copies the link with the token", async () => {
    get.mockReturnValue(answer("first"))
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    renderPanel()

    await user.click(await screen.findByRole("button", { name: "Kopírovat odkaz" }))

    expect(get).toHaveBeenCalledWith("events/e1/invite-link")
    expect(writeText).toHaveBeenCalledWith(linkOf("first"))
  })

  it("sends the link to a chat and says it is not a public page", async () => {
    get.mockReturnValue(answer("first"))
    const user = userEvent.setup()
    renderPanel()

    await user.click(await screen.findByRole("button", { name: "Poslat do chatu" }))

    expect(await screen.findByRole("link", { name: "odkaz na akci" })).toHaveAttribute(
      "href",
      linkOf("first"),
    )
    expect(screen.getByText(/Odkaz otevře soukromou akci/)).toBeVisible()
    expect(screen.queryByText(/veřejnou stránku/)).not.toBeInTheDocument()
  })

  it("exchanges the link only after a confirmation", async () => {
    get.mockReturnValueOnce(answer("first")).mockReturnValue(answer("second"))
    post.mockReturnValue(answer("second"))
    const user = userEvent.setup()
    renderPanel()

    await user.click(await screen.findByRole("button", { name: "Vyměnit za nový" }))
    expect(post).not.toHaveBeenCalled()
    await user.click(await screen.findByRole("button", { name: "Vyměnit odkaz" }))

    expect(post).toHaveBeenCalledWith("events/e1/invite-link")
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(get).toHaveBeenCalledTimes(2)
  })

  it("turns the link off, then offers a new one", async () => {
    get.mockReturnValueOnce(answer("first")).mockReturnValue(answer(null))
    del.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderPanel()

    await user.click(await screen.findByRole("button", { name: "Vypnout" }))
    await user.click(await screen.findByRole("button", { name: "Vypnout odkaz" }))

    expect(await screen.findByRole("button", { name: "Vytvořit nový odkaz" })).toBeVisible()
    expect(del).toHaveBeenCalledWith("events/e1/invite-link")
    expect(screen.queryByRole("button", { name: "Kopírovat odkaz" })).not.toBeInTheDocument()
  })

  it("says the change failed and keeps the question open", async () => {
    get.mockReturnValue(answer("first"))
    del.mockRejectedValue(new Error("network"))
    const user = userEvent.setup()
    renderPanel()

    await user.click(await screen.findByRole("button", { name: "Vypnout" }))
    await user.click(await screen.findByRole("button", { name: "Vypnout odkaz" }))

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(screen.getByRole("button", { name: "Vypnout odkaz" })).toBeVisible()
  })

  it("offers to try again when the link does not load", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("network")) })
    renderPanel()

    expect(await screen.findByText("Zvací odkaz se nepodařilo načíst.")).toBeVisible()
    expect(screen.getByRole("button", { name: "Načíst znovu" })).toBeVisible()
  })
})
