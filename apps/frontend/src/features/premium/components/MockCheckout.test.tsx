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
  it("says it charges nothing and pays with the chosen test card", async () => {
    const user = userEvent.setup()
    const sent = server(json(200, CHECKOUT))
    await renderCheckout()

    expect(screen.getByText("Nic se nestrhává")).toBeInTheDocument()
    await user.click(await screen.findByRole("radio", { name: /4000 0000 0000 0002/ }))
    await user.click(screen.getByRole("button", { name: /Zaplatit 99\sKč/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://front.test/premium?checkout=r"))
    const pay = sent.find((request) => request.url.endsWith("/mock-gateway/checkout/pay"))
    expect(JSON.parse(pay!.body)).toEqual({
      session: "signed.session",
      cardNumber: "4000000000000002",
    })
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

    await user.click(await screen.findByRole("button", { name: /Zaplatit 99\sKč/ }))

    // The form gives way to the wait; the user is not sent back yet.
    expect(screen.queryByRole("radio")).not.toBeInTheDocument()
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
