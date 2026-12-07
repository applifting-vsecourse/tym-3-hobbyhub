import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { goTo } from "@/lib/redirect"
import { renderWithRouter } from "@/test/renderWithRouter"

import { MockCheckout } from "@/features/premium/components/MockCheckout"

vi.mock("@/lib/redirect", () => ({ goTo: vi.fn() }))

beforeEach(() => {
  vi.mocked(goTo).mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const CHECKOUT = {
  amount: 9900,
  currency: "CZK",
  description: "HobbyHub Premium – 1 month",
  purpose: "PREMIUM",
  testCards: [
    { number: "4242424242424242", behaviour: "SUCCEEDS" },
    { number: "4000000000000002", behaviour: "DECLINED" },
    { number: "4000000000000341", behaviour: "RENEWALS_FAIL" },
  ],
}

const server = (checkout: Response) => {
  const sent: { method: string; url: string; body: string }[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      sent.push({ method: request.method, url: request.url, body: await request.clone().text() })
      return request.method === "GET"
        ? checkout.clone()
        : json(200, { redirectUrl: "http://front.test/premium?checkout=r" })
    }),
  )
  return sent
}

// A card as the user types it: digits only, the page adds spaces and the slash.
const NEXT_YEAR = String((new Date().getFullYear() + 1) % 100).padStart(2, "0")
const fillCard = async (
  user: ReturnType<typeof userEvent.setup>,
  card: { number?: string; expiry?: string; cvc?: string } = {},
) => {
  await user.type(await screen.findByLabelText("Číslo karty"), card.number ?? "4242424242424242")
  await user.type(screen.getByLabelText("Platnost"), card.expiry ?? `12${NEXT_YEAR}`)
  await user.type(screen.getByLabelText("CVC"), card.cvc ?? "123")
}

const renderCheckout = (session = "signed.session", bankDelayMs = 0) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MockCheckout
        session={session}
        bankDelayMs={bankDelayMs}
      />
    </QueryClientProvider>,
  )

describe("MockCheckout", () => {
  it("says it charges nothing and pays with the typed test card", async () => {
    const user = userEvent.setup()
    const sent = server(json(200, CHECKOUT))
    await renderCheckout()

    expect(screen.getByText("Nic se nestrhává")).toBeInTheDocument()
    await fillCard(user, { number: "4000000000000002" })
    expect(screen.getByLabelText("Číslo karty")).toHaveValue("4000 0000 0000 0002")
    expect(screen.getByLabelText("Platnost")).toHaveValue(`12/${NEXT_YEAR}`)
    await user.click(screen.getByRole("button", { name: /Zaplatit 99\sKč/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://front.test/premium?checkout=r"))
    const pay = sent.find((request) => request.url.endsWith("/mock-gateway/checkout/pay"))
    expect(JSON.parse(pay!.body)).toEqual({
      session: "signed.session",
      cardNumber: "4000000000000002",
      expiry: `12/${NEXT_YEAR}`,
      cvc: "123",
    })
  })

  // It runs in production: a real card never leaves the browser.
  it("refuses a real card without sending it", async () => {
    const user = userEvent.setup()
    const sent = server(json(200, CHECKOUT))
    await renderCheckout()

    await fillCard(user, { number: "4111111111111111" })
    await user.click(screen.getByRole("button", { name: /Zaplatit 99\sKč/ }))

    expect(
      await screen.findByText(
        "Toto je testovací brána. Zadejte prosím testovací kartu, skutečnou kartu neposíláme.",
      ),
    ).toBeInTheDocument()
    expect(sent.some((request) => request.url.endsWith("/mock-gateway/checkout/pay"))).toBe(false)
    expect(goTo).not.toHaveBeenCalled()
  })

  it.each([
    [
      "a number failing the check digit",
      { number: "4242424242424241" },
      "Zadejte platné číslo karty.",
    ],
    [
      "an expired card",
      { expiry: "0120" },
      "Zadejte platnost ve tvaru MM/RR, která ještě neskončila.",
    ],
    ["a short CVC", { cvc: "12" }, "Zadejte CVC ze zadní strany karty."],
  ])("says what is wrong with %s", async (_name, card, message) => {
    const user = userEvent.setup()
    const sent = server(json(200, CHECKOUT))
    await renderCheckout()

    await fillCard(user, card)
    await user.click(screen.getByRole("button", { name: /Zaplatit 99\sKč/ }))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(sent.some((request) => request.url.endsWith("/mock-gateway/checkout/pay"))).toBe(false)
  })

  it.each([
    ["4242", "Visa", "4242"],
    ["5555555555554444", "Mastercard", "5555 5555 5555 4444"],
    ["3782822463100059", "American Express", "3782 822463 10005"],
  ])("tells which card %s is, grouped as it is printed", async (typed, brand, shown) => {
    const user = userEvent.setup()
    server(json(200, CHECKOUT))
    await renderCheckout()

    await user.type(await screen.findByLabelText("Číslo karty"), typed)

    expect(screen.getByText(brand)).toBeInTheDocument()
    expect(screen.getByLabelText("Číslo karty")).toHaveValue(shown)
  })

  it("goes back without paying", async () => {
    const user = userEvent.setup()
    const sent = server(json(200, CHECKOUT))
    await renderCheckout()

    await user.click(await screen.findByRole("button", { name: "Zrušit platbu" }))

    await waitFor(() => expect(goTo).toHaveBeenCalled())
    expect(sent.some((request) => request.url.endsWith("/mock-gateway/checkout/cancel"))).toBe(true)
  })

  it("says when the payment does not exist or expired", async () => {
    server(json(404, {}))
    await renderCheckout()

    expect(
      await screen.findByText("Platba neexistuje, nebo jí vypršel čas. Začněte prosím znovu."),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Zpět na Premium" })).toHaveAttribute(
      "href",
      "/premium",
    )
  })

  it("asks nothing without a session", async () => {
    const sent = server(json(200, CHECKOUT))
    await renderCheckout("")

    expect(
      screen.getByText("Platba neexistuje, nebo jí vypršel čas. Začněte prosím znovu."),
    ).toBeInTheDocument()
    expect(sent).toEqual([])
  })

  it("talks to the bank before it sends the user back", async () => {
    const user = userEvent.setup()
    server(json(200, CHECKOUT))
    await renderCheckout("signed.session", 60_000)

    await fillCard(user)
    await user.click(screen.getByRole("button", { name: /Zaplatit 99\sKč/ }))

    // The form gives way to the wait; the user is not sent back yet.
    expect(await screen.findByText("Ověřujeme platbu u banky…")).toBeInTheDocument()
    expect(screen.queryByLabelText("Číslo karty")).not.toBeInTheDocument()
    expect(goTo).not.toHaveBeenCalled()
  })

  it("says a verification payment is refunded", async () => {
    server(json(200, { ...CHECKOUT, amount: 100, purpose: "CARD_VERIFICATION" }))
    await renderCheckout()

    expect(
      await screen.findByText("Ověřovací platba: částka se vám hned vrátí."),
    ).toBeInTheDocument()
  })

  // #334: a payment for an event says what it is for, in the user's language.
  it("says the payment is for promoting an event", async () => {
    server(json(200, { ...CHECKOUT, amount: 2900, purpose: "EVENT_PROMOTION" }))
    await renderCheckout()

    expect(await screen.findByText("HobbyHub – propagace akce")).toBeInTheDocument()
    expect(screen.queryByText(/předplatné/)).not.toBeInTheDocument()
  })

  // Review of #340: it said "předplatné na 1 měsíc" for a topping.
  it("says a topping is paid for, not premium", async () => {
    server(json(200, { ...CHECKOUT, amount: 2900, purpose: "EVENT_TOPPING" }))
    await renderCheckout()

    expect(await screen.findByText("HobbyHub – topování akce")).toBeInTheDocument()
    expect(screen.queryByText(/předplatné na 1 měsíc/)).not.toBeInTheDocument()
  })
})
