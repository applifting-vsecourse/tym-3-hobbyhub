import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { ChatDock } from "@/features/chat/components/ChatDock"
import { chatDrafts, chatPanel, resetChatPanel } from "@/features/chat/lib/chatPanel"

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, post },
}))

const answers = (body: unknown) => ({ json: () => Promise.resolve(body) })

const renderDock = async (props = { isEnabled: true, isOnMessagesPage: false }) => {
  get.mockImplementation((url: string) =>
    url === "conversations/unread-count"
      ? answers({ count: 2 })
      : url === "conversations"
        ? answers({ items: [], nextOffset: null })
        : answers({
            friend: { id: "libor", name: "Libor", image: null },
            items: [],
            nextBefore: null,
          }),
  )
  const user = userEvent.setup()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ChatDock {...props} />
    </QueryClientProvider>,
  )
  return user
}

describe("ChatDock", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetChatPanel()
  })

  it("shows the floating button with the unread count in its name", async () => {
    await renderDock()
    expect(await screen.findByRole("button", { name: "Zprávy, 2 nepřečtené" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })

  it.each([
    ["a visitor or the administration", { isEnabled: false, isOnMessagesPage: false }],
    ["the messages page", { isEnabled: true, isOnMessagesPage: true }],
  ])("is not there for %s", async (_, props) => {
    await renderDock(props)
    expect(screen.queryByRole("button", { name: /Zprávy/ })).toBeNull()
  })

  it("forgets the open conversation and what was half-written after a sign-out", async () => {
    chatPanel.open("libor")
    chatDrafts.set("libor", "Rozepsané")
    await renderDock({ isEnabled: false, isOnMessagesPage: false })
    expect(chatDrafts.get("libor")).toBe("")
    await renderDock()
    expect(await screen.findByRole("button", { name: /Zprávy/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })

  it("opens the panel with the overview, leaves the page usable and closes with Escape", async () => {
    const user = await renderDock()
    const launcher = await screen.findByRole("button", { name: /Zprávy/ })

    await user.click(launcher)
    const panel = screen.getByRole("dialog", { name: "Zprávy" })
    expect(panel).not.toHaveAttribute("aria-modal", "true")
    expect(launcher).toHaveAttribute("aria-expanded", "true")
    expect(await screen.findByText(/Zatím si s nikým nepíšeš/)).toBeInTheDocument()

    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(launcher).toHaveFocus()
  })

  it("opens straight on a conversation and goes back to the overview", async () => {
    const user = await renderDock()
    chatPanel.open("libor")

    expect(await screen.findByRole("link", { name: "Libor" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Zpět na přehled zpráv" }))
    expect(await screen.findByText(/Zatím si s nikým nepíšeš/)).toBeInTheDocument()
  })

  it("keeps what was written to a friend when the panel closes and opens again", async () => {
    const user = await renderDock()
    chatPanel.open("libor")
    await user.type(await screen.findByRole("textbox", { name: "Zpráva" }), "Rozepsané")

    await user.click(screen.getByRole("button", { name: "Zavřít zprávy" }))
    await user.click(screen.getByRole("button", { name: /Zprávy/ }))

    expect(await screen.findByRole("textbox", { name: "Zpráva" })).toHaveValue("Rozepsané")
  })
})
