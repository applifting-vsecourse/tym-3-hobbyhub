import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { Conversation } from "@/features/chat/components/Conversation"
import { resetChatPanel } from "@/features/chat/lib/chatPanel"

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, post },
}))

const answers = (body: unknown) => ({ json: () => Promise.resolve(body) })
const aMessage = (id: string, senderId: string, body: string) => ({
  id,
  body,
  createdAt: "2026-12-20T10:00:00.000Z",
  senderId,
})
// Newest first, as the server sends it.
const aPage = (items: object[], nextBefore: string | null = null) => ({
  friend: { id: "libor", name: "Libor", image: null },
  items,
  nextBefore,
})

const renderConversation = async (page: object | Error = aPage([])) => {
  get.mockImplementation(() =>
    page instanceof Error ? { json: () => Promise.reject(page) } : answers(page),
  )
  post.mockImplementation((url: string, options?: { json: { body: string } }) =>
    url.endsWith("/read")
      ? Promise.resolve(new Response(null, { status: 204 }))
      : answers(aMessage("new", "me", options!.json.body)),
  )
  const user = userEvent.setup()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Conversation
        friendId="libor"
        back={null}
      />
    </QueryClientProvider>,
  )
  return user
}

describe("Conversation", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetChatPanel()
  })

  it("shows the messages, the oldest at the top, as plain text", async () => {
    await renderConversation(
      aPage([aMessage("m2", "libor", "<b>Jasně</b>"), aMessage("m1", "me", "Jdeš ve čtvrtek?")]),
    )

    const log = await screen.findByRole("log", { name: "Konverzace s Libor" })
    const texts = [...log.querySelectorAll("li p")].map((p) => p.textContent)
    expect(texts).toEqual(["Ty: Jdeš ve čtvrtek?", "Přítel: <b>Jasně</b>"])
    expect(log.querySelector("b")).toBeNull()
  })

  it("marks the friend's messages read once they are on screen", async () => {
    await renderConversation(aPage([aMessage("m1", "libor", "Ahoj")]))
    await waitFor(() => expect(post).toHaveBeenCalledWith("conversations/libor/read"))
  })

  it("does not mark anything read without a message from the friend", async () => {
    await renderConversation(aPage([aMessage("m1", "me", "Ahoj")]))
    await screen.findByRole("log")
    expect(post).not.toHaveBeenCalled()
  })

  it("sends the message, shows it at once and empties the field", async () => {
    const user = await renderConversation()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })

    await user.type(field, "  Jdeš ve čtvrtek?  ")
    await user.click(screen.getByRole("button", { name: "Odeslat zprávu" }))

    expect(post).toHaveBeenCalledWith("conversations/libor/messages", {
      json: { body: "Jdeš ve čtvrtek?" },
    })
    expect(await screen.findByText("Jdeš ve čtvrtek?")).toBeInTheDocument()
    expect(field).toHaveValue("")
  })

  it("breaks the line where the cursor is with Ctrl+Enter", async () => {
    const user = await renderConversation()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })

    await user.type(field, "Ahojsvěte")
    await user.type(field, "{Control>}{Enter}{/Control}", {
      initialSelectionStart: 4,
      initialSelectionEnd: 4,
    })
    expect(field).toHaveValue("Ahoj\nsvěte")
    expect(post).not.toHaveBeenCalled()
    await user.keyboard("{Enter}")

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("conversations/libor/messages", {
        json: { body: "Ahoj\nsvěte" },
      }),
    )
  })

  it("sends with Enter and breaks the line with Shift+Enter on a computer", async () => {
    const user = await renderConversation()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })

    await user.type(field, "Ahoj{Shift>}{Enter}{/Shift}světe")
    expect(post).not.toHaveBeenCalled()
    await user.keyboard("{Enter}")

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("conversations/libor/messages", {
        json: { body: "Ahoj\nsvěte" },
      }),
    )
  })

  it("does not send an empty message or one of spaces only", async () => {
    const user = await renderConversation()
    await user.type(await screen.findByRole("textbox", { name: "Zpráva" }), "   ")
    await user.click(screen.getByRole("button", { name: "Odeslat zprávu" }))
    expect(post).not.toHaveBeenCalled()
  })

  it("says why a message too long does not go", async () => {
    const user = await renderConversation()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })
    await user.click(field)
    await user.paste("x".repeat(1001))
    await user.click(screen.getByRole("button", { name: "Odeslat zprávu" }))

    expect(await screen.findByText("Zpráva může mít nejvýš 1000 znaků.")).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it("keeps the text and says why when the limit is reached", async () => {
    const user = await renderConversation()
    post.mockReturnValue({
      json: () => Promise.reject(apiRefusal(["MESSAGE_LIMIT_REACHED"], { status: 429 })),
    })
    const field = await screen.findByRole("textbox", { name: "Zpráva" })

    await user.type(field, "Ještě jedna")
    await user.click(screen.getByRole("button", { name: "Odeslat zprávu" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Posíláš zprávy moc rychle. Počkej chvilku a odešli ji znovu.",
    )
    expect(field).toHaveValue("Ještě jedna")
  })

  it("keeps the text when sending fails, to send it again", async () => {
    const user = await renderConversation()
    post.mockReturnValueOnce({ json: () => Promise.reject(new TypeError("Failed to fetch")) })
    const field = await screen.findByRole("textbox", { name: "Zpráva" })

    await user.type(field, "Ahoj")
    await user.click(screen.getByRole("button", { name: "Odeslat zprávu" }))
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(field).toHaveValue("Ahoj")

    post.mockImplementation(() => answers(aMessage("m9", "me", "Ahoj")))
    await user.click(screen.getByRole("button", { name: "Odeslat zprávu" }))
    await waitFor(() => expect(field).toHaveValue(""))
  })

  it("says the conversation is not available once they are not friends", async () => {
    await renderConversation(apiRefusal(["NOT_FOUND"], { status: 404 }))
    expect(await screen.findByText("Tahle konverzace už není dostupná.")).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).toBeNull()
  })

  it("loads older messages on request", async () => {
    const user = await renderConversation(aPage([aMessage("m2", "me", "Novější")], "m2"))
    get.mockImplementation(() => answers(aPage([aMessage("m1", "me", "Starší")])))

    await user.click(await screen.findByRole("button", { name: "Načíst starší zprávy" }))

    expect(await screen.findByText("Starší")).toBeInTheDocument()
    expect(get).toHaveBeenLastCalledWith("conversations/libor/messages", {
      searchParams: { before: "m2" },
    })
  })
})
