import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { ConversationList } from "@/features/chat/components/ConversationList"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get },
}))

const answers = (body: unknown) => ({ json: () => Promise.resolve(body) })
const aSummary = (id: string, name: string, isMine: boolean, unreadCount: number) => ({
  friend: { id, name, image: null },
  lastMessage: { body: `Zpráva od ${name}`, createdAt: "2026-12-20T10:00:00.000Z", isMine },
  unreadCount,
})

const renderList = async (onOpen?: (friendId: string) => void) => {
  const user = userEvent.setup()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ConversationList onOpen={onOpen} />
    </QueryClientProvider>,
  )
  return user
}

describe("ConversationList", () => {
  beforeEach(() => vi.clearAllMocks())

  it("lists the conversations with the last message and what is unread", async () => {
    get.mockReturnValue(
      answers({
        items: [aSummary("libor", "Libor", false, 3), aSummary("eva", "Eva", true, 0)],
        nextOffset: null,
      }),
    )
    await renderList()

    const rows = await screen.findAllByRole("link")
    expect(rows[0]).toHaveTextContent("Libor")
    expect(rows[0]).toHaveTextContent("Zpráva od Libor")
    expect(rows[0]).toHaveTextContent("3 nepřečtené")
    expect(rows[0]).toHaveAttribute("href", "/messages/libor")
    expect(rows[1]).toHaveTextContent("Ty: Zpráva od Eva")
    expect(rows[1]).not.toHaveTextContent("nepřečten")
  })

  it("opens a conversation in place inside the panel", async () => {
    get.mockReturnValue(
      answers({ items: [aSummary("libor", "Libor", false, 0)], nextOffset: null }),
    )
    const onOpen = vi.fn()
    const user = await renderList(onOpen)

    await user.click(await screen.findByRole("button", { name: /Libor/ }))

    expect(onOpen).toHaveBeenCalledWith("libor")
  })

  it("explains an empty overview and leads to the friends", async () => {
    get.mockReturnValue(answers({ items: [], nextOffset: null }))
    await renderList()

    expect(await screen.findByText(/Zatím si s nikým nepíšeš/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Přejít na seznam přátel" })).toHaveAttribute(
      "href",
      "/friends",
    )
  })

  it("offers to try again when the overview fails", async () => {
    get.mockReturnValueOnce({ json: () => Promise.reject(new TypeError("offline")) })
    get.mockReturnValue(answers({ items: [], nextOffset: null }))
    const user = await renderList()

    await user.click(await screen.findByRole("button", { name: "Zkusit znovu" }))

    expect(await screen.findByText(/Zatím si s nikým nepíšeš/)).toBeInTheDocument()
  })
})
