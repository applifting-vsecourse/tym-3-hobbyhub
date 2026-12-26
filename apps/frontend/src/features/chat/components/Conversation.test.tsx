import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { Conversation } from "@/features/chat/components/Conversation"
import { resetChatPanel } from "@/features/chat/lib/chatPanel"

const { get, post, put, del } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, post, put, delete: del },
}))

const answers = (body: unknown) => ({ json: () => Promise.resolve(body) })
const aMessage = (id: string, senderId: string, body: string, more: object = {}) => ({
  id,
  body,
  createdAt: "2026-12-20T10:00:00.000Z",
  senderId,
  replyTo: null,
  reactions: [],
  ...more,
})
// Newest first, as the server sends it.
const aPage = (items: object[], nextBefore: string | null = null) => ({
  friend: { id: "libor", name: "Libor", image: null },
  items,
  nextBefore,
})

let client: QueryClient

// A message on its way, answered when the test says so.
const deferredSend = () => {
  let settle: { resolve: (body: unknown) => void; reject: (error: unknown) => void } | null = null
  post.mockImplementation((url: string) =>
    url.endsWith("/read")
      ? Promise.resolve(new Response(null, { status: 204 }))
      : {
          json: () =>
            new Promise((resolve, reject) => {
              settle = { resolve, reject }
            }),
        },
  )
  return {
    resolve: (body: unknown) => settle!.resolve(body),
    reject: (error: unknown) => settle!.reject(error),
  }
}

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
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await renderWithRouter(
    <QueryClientProvider client={client}>
      <Conversation
        friendId="libor"
        back={null}
        renderLinkPreview={(link, fallback) => (
          <div data-testid="preview">
            {`Náhled ${link.kind} ${link.id}`} {fallback}
          </div>
        )}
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

  it("leaves the friend's messages unread while the window is not seen", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden")
    try {
      await renderConversation(aPage([aMessage("m1", "libor", "Ahoj")]))
      await screen.findByRole("log")
      expect(post).not.toHaveBeenCalled()

      visibility.mockReturnValue("visible")
      document.dispatchEvent(new Event("visibilitychange"))
      await waitFor(() => expect(post).toHaveBeenCalledWith("conversations/libor/read"))
    } finally {
      visibility.mockRestore()
    }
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

  it("sends no empty message or one of spaces only, and says nothing about it", async () => {
    const user = await renderConversation()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })
    const send = screen.getByRole("button", { name: "Odeslat zprávu" })
    expect(send).toBeDisabled()

    await user.type(field, "{Enter}")
    await user.type(field, "   {Enter}")
    expect(send).toBeDisabled()
    expect(post).not.toHaveBeenCalled()
    expect(field).toBeValid()

    await user.type(field, "Ahoj")
    expect(send).toBeEnabled()
  })

  it("says nothing about a field emptied after a message too long", async () => {
    const user = await renderConversation()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })
    await user.click(field)
    await user.paste("x".repeat(1001))
    await user.keyboard("{Enter}")
    expect(await screen.findByText(/nejvýš 1000 znaků/)).toBeInTheDocument()
    await user.clear(field)
    await waitFor(() => expect(field).toBeValid())
    expect(screen.queryByText(/Invalid input|nejvýš/)).toBeNull()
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

  it("hides a conversation already on screen once the friendship ends", async () => {
    await renderConversation(aPage([aMessage("m1", "libor", "Ahoj")]))
    expect(await screen.findByText("Ahoj")).toBeInTheDocument()

    const gone = apiRefusal(["NOT_FOUND"], { status: 404 })
    get.mockImplementation(() => ({ json: () => Promise.reject(gone) }))
    await client.invalidateQueries()

    expect(await screen.findByText("Tahle konverzace už není dostupná.")).toBeInTheDocument()
    expect(screen.queryByText("Ahoj")).toBeNull()
    expect(screen.queryByRole("textbox")).toBeNull()
  })

  it("keeps what is typed while the message before is on its way", async () => {
    const user = await renderConversation()
    const sending = deferredSend()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })

    await user.type(field, "Prvni{Enter}")
    expect(field).toHaveValue("")
    await user.type(field, "druha")
    sending.resolve(aMessage("m9", "me", "Prvni"))

    expect(await screen.findByText("Prvni")).toBeInTheDocument()
    expect(field).toHaveValue("druha")
  })

  it("puts a failed message back, before what was typed since", async () => {
    const user = await renderConversation()
    const sending = deferredSend()
    const field = await screen.findByRole("textbox", { name: "Zpráva" })

    await user.type(field, "Prvni{Enter}")
    await user.type(field, "druha")
    sending.reject(new TypeError("Failed to fetch"))

    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(field).toHaveValue("Prvni\ndruha")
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

  describe("reactions", () => {
    const openActions = async (user: Awaited<ReturnType<typeof renderConversation>>) =>
      user.click(await screen.findByRole("button", { name: "Reagovat nebo odpovědět" }))

    it("offers the six reactions and shows the chosen one on the message", async () => {
      const user = await renderConversation(aPage([aMessage("m1", "libor", "Ahoj")]))
      put.mockReturnValue(
        answers(
          aMessage("m1", "libor", "Ahoj", { reactions: [{ userId: "me", reaction: "HEART" }] }),
        ),
      )
      await openActions(user)
      const offer = within(screen.getByRole("group", { name: "Reakce" })).getAllByRole("button")
      expect(offer.map((button) => button.getAttribute("aria-label"))).toEqual([
        "Palec nahoru",
        "Palec dolů",
        "Srdíčko",
        "Smích",
        "Smutek",
        "Překvapení",
      ])

      await user.click(screen.getByRole("button", { name: "Srdíčko" }))

      expect(put).toHaveBeenCalledWith("conversations/libor/messages/m1/reaction", {
        json: { reaction: "HEART" },
      })
      expect(await screen.findByText("Srdíčko: Ty")).toBeInTheDocument()
    })

    it("keeps the other messages from answering the mouse while the offer is open", async () => {
      const user = await renderConversation(aPage([aMessage("m1", "libor", "Ahoj")]))
      await openActions(user)
      expect(document.body).toHaveStyle({ pointerEvents: "none" })
      await user.keyboard("{Escape}")
      await waitFor(() => expect(document.body).not.toHaveStyle({ pointerEvents: "none" }))
    })

    it("takes my reaction away when I choose it again, the friend's stays", async () => {
      const theirs = { userId: "libor", reaction: "HEART" }
      const user = await renderConversation(
        aPage([
          aMessage("m1", "libor", "Ahoj", {
            reactions: [theirs, { userId: "me", reaction: "HEART" }],
          }),
        ]),
      )
      del.mockReturnValue(answers(aMessage("m1", "libor", "Ahoj", { reactions: [theirs] })))
      expect(await screen.findByText("Srdíčko: Libor, Ty")).toBeInTheDocument()

      await openActions(user)
      const mine = screen.getByRole("button", { name: "Srdíčko" })
      expect(mine).toHaveAttribute("aria-pressed", "true")
      await user.click(mine)

      expect(del).toHaveBeenCalledWith("conversations/libor/messages/m1/reaction")
      expect(await screen.findByText("Srdíčko: Libor")).toBeInTheDocument()
    })
  })

  describe("replies", () => {
    const question = aMessage("m1", "libor", "Jdeš ve čtvrtek?")
    const startReply = async (user: Awaited<ReturnType<typeof renderConversation>>) => {
      await user.click(await screen.findByRole("button", { name: "Reagovat nebo odpovědět" }))
      await user.click(screen.getByRole("button", { name: "Odpovědět" }))
    }

    it("sends the answer with the message it answers", async () => {
      const user = await renderConversation(aPage([question]))
      await startReply(user)

      expect(screen.getByText("Odpovídáš na zprávu: Libor")).toBeInTheDocument()
      const field = screen.getByRole("textbox", { name: "Zpráva" })
      await waitFor(() => expect(field).toHaveFocus())
      await user.keyboard("Jdu{Enter}")

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith("conversations/libor/messages", {
          json: { body: "Jdu", replyToId: "m1" },
        }),
      )
      await waitFor(() => expect(screen.queryByText("Odpovídáš na zprávu: Libor")).toBeNull())
    })

    it("keeps an answer begun while the one before is on its way", async () => {
      const user = await renderConversation(
        aPage([aMessage("m2", "libor", "A v pátek?"), question]),
      )
      const sending = deferredSend()
      // The oldest at the top: the question first.
      const [older] = await screen.findAllByRole("button", { name: "Reagovat nebo odpovědět" })
      await user.click(older!)
      await user.click(screen.getByRole("button", { name: "Odpovědět" }))
      await user.keyboard("Jdu{Enter}")

      const [, newer] = screen.getAllByRole("button", { name: "Reagovat nebo odpovědět" })
      await user.click(newer!)
      await user.click(screen.getByRole("button", { name: "Odpovědět" }))
      sending.resolve(
        aMessage("m9", "me", "Jdu", {
          replyTo: { id: "m1", senderId: "libor", body: question.body },
        }),
      )

      await waitFor(() => expect(screen.getAllByText("Jdu").length).toBeGreaterThan(0))
      const replyBar = screen.getByText("Odpovídáš na zprávu: Libor").parentElement!
      expect(within(replyBar).getByText("A v pátek?")).toBeInTheDocument()
    })

    it("sends an ordinary message after the answer is cancelled", async () => {
      const user = await renderConversation(aPage([question]))
      await startReply(user)
      await user.click(screen.getByRole("button", { name: "Zrušit odpověď" }))
      await user.type(screen.getByRole("textbox", { name: "Zpráva" }), "Ahoj{Enter}")
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith("conversations/libor/messages", {
          json: { body: "Ahoj" },
        }),
      )
    })

    it("quotes the message answered and offers no second answer to it", async () => {
      const user = await renderConversation(
        aPage([
          aMessage("m2", "me", "Jdu", {
            replyTo: { id: "m1", senderId: "libor", body: "Jdeš ve čtvrtek?" },
          }),
          question,
        ]),
      )
      const quote = (await screen.findByText("Odpověď na zprávu: Libor")).closest("blockquote")
      expect(quote).toHaveTextContent("Jdeš ve čtvrtek?")

      const [first] = screen.getAllByRole("button", { name: "Reagovat nebo odpovědět" })
      await user.click(first!)
      expect(screen.getByRole("button", { name: "Na tuhle zprávu už máš odpověď" })).toBeDisabled()
    })

    it("keeps the text when the server refuses a second answer", async () => {
      const user = await renderConversation(aPage([question]))
      await startReply(user)
      post.mockImplementation(() => ({
        json: () => Promise.reject(apiRefusal(["ALREADY_REPLIED"], { status: 409 })),
      }))
      await user.type(screen.getByRole("textbox", { name: "Zpráva" }), "Jdu{Enter}")
      expect(await screen.findByText(/Na tuhle zprávu už máš odpověď/)).toBeInTheDocument()
      expect(screen.getByRole("textbox", { name: "Zpráva" })).toHaveValue("Jdu")
    })
  })

  describe("links to events and groups", () => {
    const address = `${window.location.origin}/events/e1`
    const showing = (body: string) => renderConversation(aPage([aMessage("m1", "libor", body)]))

    it("keeps a link inside a sentence beside its preview, and any other address as text", async () => {
      await showing(`Koukni ${address} a https://example.com/events/e2`)
      expect(await screen.findByRole("link", { name: address })).toHaveAttribute(
        "href",
        "/events/e1",
      )
      expect(screen.getAllByTestId("preview")).toHaveLength(1)
      expect(screen.getByTestId("preview")).toHaveTextContent(/^Náhled event e1$/)
    })

    it("lets the preview stand for a link at the end, handing it the link to fall back on", async () => {
      await showing(`Nejdeš? ${address}`)
      const text = await screen.findByText("Nejdeš?", { selector: "p" })
      expect(text).not.toHaveTextContent(address)
      expect(
        within(screen.getByTestId("preview")).getByRole("link", { name: address }),
      ).toBeVisible()
    })

    it("shows a message of nothing but a link as its preview, still with its author and actions", async () => {
      await showing(address)
      const item = (await screen.findByTestId("preview")).closest("li")!
      expect(item.querySelector("p")).toBeNull()
      expect(within(item).getByText("Přítel:")).toBeInTheDocument()
      expect(
        within(item).getByRole("button", { name: "Reagovat nebo odpovědět" }),
      ).toBeInTheDocument()
    })

    it("names the link in a quote instead of writing it out", async () => {
      await renderConversation(
        aPage([
          aMessage("m2", "me", "Jdu", {
            replyTo: { id: "m1", senderId: "libor", body: `Nejdeš? ${address}` },
          }),
        ]),
      )
      expect(await screen.findByText("Nejdeš? Odkaz na akci")).toBeInTheDocument()
    })
  })
})
