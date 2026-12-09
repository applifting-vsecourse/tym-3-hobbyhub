import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { goTo } from "@/lib/redirect"
import { renderWithRouter } from "@/test/renderWithRouter"

import { TopEventAction } from "@/features/event-topping/components/TopEventAction"

// #298, ADR-0037: "Topovat akci" on the detail of the main organizer's event;
// #299, ADR-0038: one more for 29 Kč once the month's are spent.

vi.mock("@/lib/redirect", () => ({ goTo: vi.fn() }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(goTo).mockClear()
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const RENEWS_AT = "2030-02-10T00:00:00.000Z"
const allowance = (used: number) => ({ limit: 3, used, remaining: 3 - used, renewsAt: RENEWS_AT })
const PRICE = { amount: 2900, currency: "CZK" }

type Routes = Record<string, () => Response>

// Answers by "METHOD path"; records what was sent.
const server = (routes: Routes) => {
  const sent: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname.replace(/^.*?\/(event-toppings|events)/, "$1")
      sent.push(`${request.method} ${path}`)
      const answer = routes[`${request.method} ${path}`]
      return Promise.resolve(answer ? answer() : json(404, {}))
    }),
  )
  return sent
}

const renderAction = (props: Partial<Parameters<typeof TopEventAction>[0]> = {}) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TopEventAction
        event={{ id: "e1", startAt: new Date(2030, 0, 20, 18, 0), isTopped: false }}
        userId="u1"
        {...props}
      />
    </QueryClientProvider>,
  )

const openSheet = async (label = "Topovat akci (funkce Premium)") => {
  await userEvent.setup().click(screen.getByRole("button", { name: label }))
  return screen.findByRole("dialog", { name: "Topování akce" })
}

describe("TopEventAction", () => {
  it("says until when it goes first and what is left, then tops the event", async () => {
    const sent = server({
      "GET event-toppings/mine": () =>
        json(200, { allowance: allowance(1), events: [], price: PRICE }),
      "POST events/e1/topping": () => json(201, allowance(2)),
    })
    await renderAction()

    const sheet = await openSheet()
    expect(await within(sheet).findByText("do 20. 1.")).toBeInTheDocument()
    expect(within(sheet).getByText(/vám zbývají 2 topování z 3/)).toBeInTheDocument()

    await userEvent.setup().click(within(sheet).getByRole("button", { name: "Topovat akci" }))

    await waitFor(() => expect(sent).toContain("POST events/e1/topping"))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("leads to Premium without it, looking the same", async () => {
    const sent = server({
      "GET event-toppings/mine": () => json(200, { allowance: null, events: [], price: PRICE }),
    })
    await renderAction()

    const sheet = await openSheet()

    expect(await within(sheet).findByRole("link", { name: "Zobrazit Premium" })).toHaveAttribute(
      "href",
      "/premium",
    )
    expect(within(sheet).queryByRole("button", { name: "Topovat akci" })).not.toBeInTheDocument()
    expect(sent).not.toContain("POST events/e1/topping")
  })

  it("offers one more for 29 Kč once the month is spent, paid at the gateway", async () => {
    const sent = server({
      "GET event-toppings/mine": () =>
        json(200, { allowance: allowance(3), events: [], price: PRICE }),
      "POST events/e1/topping/checkout": () =>
        json(201, { redirectUrl: "https://gateway.test/cs1" }),
    })
    await renderAction()

    const sheet = await openSheet()
    expect(
      await within(sheet).findByText(/Tuto akci můžete topovat hned za 29\sKč/),
    ).toBeInTheDocument()
    expect(within(sheet).queryByRole("button", { name: "Topovat akci" })).not.toBeInTheDocument()

    await userEvent
      .setup()
      .click(within(sheet).getByRole("button", { name: /Zaplatit 29\sKč a topovat/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("https://gateway.test/cs1"))
    expect(sent).toContain("POST events/e1/topping/checkout")
    expect(sent).not.toContain("POST events/e1/topping")
  })

  it("says why the server sold no topping", async () => {
    server({
      "GET event-toppings/mine": () =>
        json(200, { allowance: allowance(3), events: [], price: PRICE }),
      "POST events/e1/topping/checkout": () =>
        json(400, { statusCode: 400, message: ["x"], violations: ["INCLUDED_TOPPING_LEFT"] }),
    })
    await renderAction()

    const sheet = await openSheet()
    await userEvent
      .setup()
      .click(await within(sheet).findByRole("button", { name: /Zaplatit 29\sKč a topovat/ }))

    expect(
      await within(sheet).findByText("Dokud vám zbývá topování v ceně Premium, použije se to."),
    ).toBeInTheDocument()
    expect(goTo).not.toHaveBeenCalled()
  })

  it("says why the server refused", async () => {
    server({
      "GET event-toppings/mine": () =>
        json(200, { allowance: allowance(0), events: [], price: PRICE }),
      "POST events/e1/topping": () =>
        json(400, { statusCode: 400, message: ["x"], violations: ["EVENT_NOT_TOPPABLE"] }),
    })
    await renderAction()

    const sheet = await openSheet()
    await within(sheet).findByText(/vám zbývají 3 topování z 3/)
    await userEvent.setup().click(within(sheet).getByRole("button", { name: "Topovat akci" }))

    expect(
      await within(sheet).findByText("Topovat jde jen veřejnou akci, která ještě nezačala."),
    ).toBeInTheDocument()
  })

  it("only says so for an event topped already", async () => {
    server({
      "GET event-toppings/mine": () =>
        json(200, { allowance: allowance(1), events: [], price: PRICE }),
    })
    await renderAction({
      event: { id: "e1", startAt: new Date(2030, 0, 20, 18, 0), isTopped: true },
    })

    const sheet = await openSheet("Topování akce (funkce Premium)")

    expect(await within(sheet).findByText(/Akce je topovaná do svého začátku/)).toBeInTheDocument()
    expect(within(sheet).queryByRole("button", { name: "Topovat akci" })).not.toBeInTheDocument()
  })

  it("offers itself right after the event was created", async () => {
    server({
      "GET event-toppings/mine": () =>
        json(200, { allowance: allowance(0), events: [], price: PRICE }),
    })
    const onOfferShown = vi.fn()
    await renderAction({ isOffered: true, onOfferShown })

    expect(await screen.findByRole("dialog", { name: "Topování akce" })).toBeInTheDocument()
    expect(onOfferShown).toHaveBeenCalled()
  })

  it("does not offer itself without premium", async () => {
    server({
      "GET event-toppings/mine": () => json(200, { allowance: null, events: [], price: PRICE }),
    })
    const onOfferShown = vi.fn()
    await renderAction({ isOffered: true, onOfferShown })

    await waitFor(() => expect(onOfferShown).toHaveBeenCalled())
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
