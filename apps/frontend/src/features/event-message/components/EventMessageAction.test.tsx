import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HTTPError } from "ky"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { apiErrorBody } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { EventMessageAction } from "@/features/event-message/components/EventMessageAction"

const { get, post, toast } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  toast: { success: vi.fn() },
}))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, post },
}))
vi.mock("sonner", () => ({ toast }))

// As the server sends it.
const aState = (overrides: object = {}) => ({
  recipients: [
    { id: "p1", name: "Anna", image: null },
    { id: "p2", name: "Bára", image: null },
    { id: "p3", name: "Cyril", image: null },
  ],
  violations: [],
  limit: 5,
  remaining: 4,
  nextAllowedAt: null,
  ...overrides,
})
const answers = (body: object) => ({ json: () => Promise.resolve(body) })
const aSent = (recipientCount: number) => ({
  id: "m1",
  createdAt: "2030-01-10T12:00:00.000Z",
  recipientCount,
  remaining: 3,
  nextAllowedAt: null,
})

const renderAction = async (state: object = aState()) => {
  get.mockReturnValue(answers(state))
  const user = userEvent.setup()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventMessageAction eventId="e1" />
    </QueryClientProvider>,
  )
  return user
}

const openSheet = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole("button", { name: "Napsat účastníkům" }))
  return screen.findByRole("dialog")
}

describe("EventMessageAction (#329)", () => {
  beforeEach(() => vi.clearAllMocks())

  it("offers to write to the participants it may reach", async () => {
    await renderAction()

    expect(await screen.findByRole("button", { name: "Napsat účastníkům" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Zpráva účastníkům" })).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith("events/e1/messaging")
  })

  it.each([
    ["EVENT_CANCELLED", "Akce je zrušená, zprávu účastníkům už poslat nejde."],
    [
      "EVENT_NOT_PUBLISHED",
      "Akce je zatím koncept a nemá účastníky. Napsat jim půjde po zveřejnění.",
    ],
    ["NO_RECIPIENTS", "Akce zatím nemá žádné schválené účastníky, kterým byste mohli napsat."],
  ])("explains %s instead of offering the form", async (violation, text) => {
    await renderAction(aState({ violations: [violation] }))

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Napsat účastníkům" })).toBeNull()
  })

  it("says when the next message may go once the limit is reached", async () => {
    await renderAction(
      aState({
        violations: ["LIMIT_REACHED"],
        remaining: 0,
        nextAllowedAt: "2030-01-11T08:30:00.000Z",
      }),
    )

    expect(
      await screen.findByText(/Za posledních 24 hodin odešlo k akci 5 zpráv. Další můžete poslat /),
    ).toHaveTextContent("11. ledna 2030")
    expect(screen.queryByRole("button", { name: "Napsat účastníkům" })).toBeNull()
  })

  it("sends a message to every participant and says to how many", async () => {
    const user = await renderAction()
    post.mockReturnValue(answers(aSent(3)))
    const sheet = await openSheet(user)

    expect(within(sheet).getByRole("radio", { name: "Všem účastníkům (3)" })).toBeChecked()
    expect(
      within(sheet).getByText(
        "E-mail text zprávy ani název akce neobsahuje, jen upozornění s odkazem do aplikace.",
      ),
    ).toBeInTheDocument()
    expect(
      within(sheet).getByText("Za 24 hodin můžete k akci poslat ještě 4 zprávy z 5."),
    ).toBeInTheDocument()
    await user.type(
      within(sheet).getByRole("textbox", { name: "Zpráva" }),
      "  Vezměte si sálovky.  ",
    )
    await user.click(within(sheet).getByRole("button", { name: "Odeslat zprávu" }))

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("events/e1/messages", {
        json: { message: "Vezměte si sálovky." },
      }),
    )
    expect(toast.success).toHaveBeenCalledWith("Zpráva odešla 3 účastníkům.")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("sends a message only to the participants picked", async () => {
    const user = await renderAction()
    post.mockReturnValue(answers(aSent(2)))
    const sheet = await openSheet(user)

    await user.click(within(sheet).getByRole("radio", { name: "Jen vybraným" }))
    await user.click(within(sheet).getByRole("checkbox", { name: "Cyril" }))
    await user.click(within(sheet).getByRole("checkbox", { name: "Anna" }))
    await user.type(within(sheet).getByRole("textbox", { name: "Zpráva" }), "Sraz u vchodu B.")
    await user.click(within(sheet).getByRole("button", { name: "Odeslat zprávu" }))

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("events/e1/messages", {
        json: { message: "Sraz u vchodu B.", recipientIds: ["p1", "p3"] },
      }),
    )
    expect(toast.success).toHaveBeenCalledWith("Zpráva odešla 2 účastníkům.")
  })

  it("sends nothing without a message", async () => {
    const user = await renderAction()
    const sheet = await openSheet(user)

    await user.type(within(sheet).getByRole("textbox", { name: "Zpráva" }), "   ")
    await user.click(within(sheet).getByRole("button", { name: "Odeslat zprávu" }))

    expect(await within(sheet).findByText("Napište zprávu.")).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it("sends nothing longer than 1000 characters", async () => {
    const user = await renderAction()
    const sheet = await openSheet(user)

    await user.click(within(sheet).getByRole("textbox", { name: "Zpráva" }))
    await user.paste("🏐".repeat(1001))

    expect(within(sheet).getByText("1001 / 1000")).toBeInTheDocument()
    await user.click(within(sheet).getByRole("button", { name: "Odeslat zprávu" }))

    expect(await within(sheet).findByText("Zpráva může mít nejvýš 1000 znaků.")).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it("sends nothing when nobody is picked", async () => {
    const user = await renderAction()
    const sheet = await openSheet(user)

    await user.click(within(sheet).getByRole("radio", { name: "Jen vybraným" }))
    await user.type(within(sheet).getByRole("textbox", { name: "Zpráva" }), "Ahoj.")
    await user.click(within(sheet).getByRole("button", { name: "Odeslat zprávu" }))

    expect(await within(sheet).findByText("Vyberte aspoň jednoho příjemce.")).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it("keeps the message and says why when the server refuses it", async () => {
    const user = await renderAction()
    const error = new HTTPError(
      new Response("{}", { status: 400 }),
      new Request("http://x/api/events/e1/messages"),
      {} as never,
    )
    Object.assign(error, {
      data: apiErrorBody(["LIMIT_REACHED"], {
        details: { nextAllowedAt: "2030-01-11T08:30:00.000Z" },
      }),
    })
    post.mockReturnValue({ json: () => Promise.reject(error) })
    const sheet = await openSheet(user)

    await user.type(within(sheet).getByRole("textbox", { name: "Zpráva" }), "Ahoj.")
    await user.click(within(sheet).getByRole("button", { name: "Odeslat zprávu" }))

    expect(
      await within(sheet).findByText(/Další můžete poslat .*11\. ledna 2030/),
    ).toBeInTheDocument()
    expect(within(sheet).getByRole("textbox", { name: "Zpráva" })).toHaveValue("Ahoj.")
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("lets the organizer retry when the participants did not load", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("down")) })
    const user = userEvent.setup()
    await renderWithRouter(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <EventMessageAction eventId="e1" />
      </QueryClientProvider>,
    )

    expect(await screen.findByText("Nepodařilo se načíst, komu můžete napsat.")).toBeInTheDocument()
    get.mockReturnValue(answers(aState()))
    await user.click(screen.getByRole("button", { name: "Zkusit znovu" }))

    expect(await screen.findByRole("button", { name: "Napsat účastníkům" })).toBeInTheDocument()
  })
})
