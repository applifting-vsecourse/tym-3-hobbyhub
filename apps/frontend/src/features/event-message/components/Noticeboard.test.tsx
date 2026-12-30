import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { Noticeboard } from "@/features/event-message/components/Noticeboard"

const { get, post, put, patch, del, toast } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, post, put, patch, delete: del },
}))
vi.mock("sonner", () => ({ toast }))

const answers = (body: object) => ({ json: () => Promise.resolve(body) })

const aMessage = (overrides: object = {}) => ({
  id: "m1",
  createdAt: "2030-01-10T12:00:00.000Z",
  editedAt: null,
  body: "Hrajeme na umělce.",
  sender: { id: "o1", name: "Tomáš K.", image: null, isMainOrganizer: true },
  isForPicked: false,
  canEdit: false,
  canDelete: false,
  reactions: [
    { emoji: "👍", count: 2, isMine: false },
    { emoji: "❤️", count: 0, isMine: false },
  ],
  poll: null,
  ...overrides,
})
const aPage = (overrides: object = {}) => ({
  items: [aMessage()],
  total: 1,
  isOrganizer: false,
  isOpen: true,
  ...overrides,
})
const aPoll = {
  options: [
    { id: "a", label: "V šest", count: 1 },
    { id: "b", label: "V sedm", count: 3 },
  ],
  myOptionId: "a",
}

const renderBoard = async (page: object = aPage(), isOrganizer = false) => {
  get.mockReturnValue(answers(page))
  const user = userEvent.setup()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Noticeboard
        eventId="e1"
        userId="u1"
        isOrganizer={isOrganizer}
      />
    </QueryClientProvider>,
  )
  return user
}

describe("Noticeboard", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows the messages to a participant, without a way to write or delete", async () => {
    await renderBoard()

    expect(await screen.findByText("Hrajeme na umělce.")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Nástěnka" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Akce se zprávou" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Napsat účastníkům" })).toBeNull()
  })

  it("says when nothing was written yet", async () => {
    await renderBoard(aPage({ items: [], total: 0 }))

    expect(
      await screen.findByText("Organizátor zatím nic nenapsal. Jeho zprávy se objeví tady."),
    ).toBeInTheDocument()
  })

  it("gives a reaction", async () => {
    put.mockResolvedValue(undefined)
    const user = await renderBoard()

    await user.click(await screen.findByRole("button", { name: "👍 2" }))

    expect(put).toHaveBeenCalledWith("events/e1/board/m1/reaction", {
      json: { emoji: "👍", isOn: true },
    })
  })

  it("changes a vote, and says why when the event is over", async () => {
    put.mockRejectedValue(apiRefusal(["BOARD_CLOSED"]))
    const user = await renderBoard(aPage({ items: [aMessage({ poll: aPoll })] }))

    await user.click(await screen.findByRole("button", { name: /V sedm/ }))

    expect(put).toHaveBeenCalledWith("events/e1/board/m1/vote", { json: { optionId: "b" } })
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Akce už skončila nebo je zrušená, reagovat a hlasovat už nejde.",
      ),
    )
  })

  it("takes no reactions or votes once it is closed", async () => {
    await renderBoard(aPage({ isOpen: false, items: [aMessage({ poll: aPoll })] }))

    expect(await screen.findByRole("button", { name: /V sedm/ })).toBeDisabled()
    expect(screen.getByRole("button", { name: "👍 2" })).toBeDisabled()
    expect(screen.queryByRole("button", { name: "❤️" })).toBeNull()
  })

  it("lets an organizer delete a message after confirming", async () => {
    del.mockResolvedValue(undefined)
    get.mockImplementation((path: string) =>
      answers(
        path.endsWith("messaging")
          ? { recipients: [], violations: [], limit: 5, remaining: 5, nextAllowedAt: null }
          : aPage({ isOrganizer: true, items: [aMessage({ canDelete: true })] }),
      ),
    )
    const user = userEvent.setup()
    await renderWithRouter(
      <QueryClientProvider client={new QueryClient()}>
        <Noticeboard
          eventId="e1"
          userId="o1"
          isOrganizer
        />
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole("button", { name: "Akce se zprávou" }))
    await user.click(await screen.findByRole("menuitem", { name: "Smazat" }))
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "Smazat zprávu" }))

    expect(del).toHaveBeenCalledWith("events/e1/board/m1")
  })

  it("loads older messages", async () => {
    const user = await renderBoard(aPage({ total: 4 }))

    await user.click(await screen.findByRole("button", { name: "Starší zprávy" }))

    expect(get).toHaveBeenLastCalledWith("events/e1/board", {
      searchParams: { limit: "3", offset: "1" },
    })
  })

  it("sends a poll with the message", async () => {
    get.mockImplementation((path: string) =>
      answers(
        path.endsWith("messaging")
          ? {
              recipients: [{ id: "p1", name: "Anna", image: null }],
              violations: [],
              limit: 5,
              remaining: 5,
              nextAllowedAt: null,
            }
          : aPage({ isOrganizer: true }),
      ),
    )
    post.mockReturnValue(
      answers({
        id: "m2",
        createdAt: "2030-01-10T12:00:00.000Z",
        recipientCount: 1,
        remaining: 4,
        nextAllowedAt: null,
      }),
    )
    const user = userEvent.setup()
    await renderWithRouter(
      <QueryClientProvider client={new QueryClient()}>
        <Noticeboard
          eventId="e1"
          userId="o1"
          isOrganizer
        />
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole("button", { name: "Napsat účastníkům" }))
    const dialog = await screen.findByRole("dialog")
    await user.type(within(dialog).getByRole("textbox", { name: "Zpráva" }), "Kdy?")
    await user.click(within(dialog).getByRole("button", { name: "Přidat anketu" }))
    await user.type(within(dialog).getByRole("textbox", { name: "Možnost 1" }), "V šest")
    await user.type(within(dialog).getByRole("textbox", { name: "Možnost 2" }), "V sedm")
    await user.click(within(dialog).getByRole("button", { name: "Odeslat zprávu" }))

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("events/e1/messages", {
        json: { message: "Kdy?", pollOptions: ["V šest", "V sedm"] },
      }),
    )
  })
})
