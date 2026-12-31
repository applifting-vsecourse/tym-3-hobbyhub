import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { goTo } from "@/lib/redirect"
import { renderWithRouter } from "@/test/renderWithRouter"

import { TopEventOffer } from "@/features/premium/components/offers/TopEventOffer"
import { peekPremiumReturn, settlePremiumReturn } from "@/features/premium/lib/premiumReturn"

vi.mock("@/lib/redirect", () => ({ goTo: vi.fn() }))

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const NONE = {
  isPremium: false,
  status: "NONE",
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [],
}

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe("TopEventOffer", () => {
  it("offers premium with the same sheet as promoting, and comes back to topping", async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      "fetch",
      vi.fn((request: Request) => {
        const path = new URL(request.url).pathname
        if (request.method === "GET" && path.endsWith("/subscription")) {
          return Promise.resolve(json(200, NONE))
        }
        if (request.method === "POST" && path.endsWith("/subscription/checkout")) {
          return Promise.resolve(json(201, { redirectUrl: "http://gateway.test/pay" }))
        }
        return Promise.resolve(json(404, {}))
      }),
    )
    await renderWithRouter(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <TopEventOffer startAt={new Date(2026, 11, 18, 18)} />
      </QueryClientProvider>,
    )

    await user.click(screen.getByRole("button", { name: "Topovat akci (funkce Premium)" }))

    const sheet = await screen.findByRole("dialog", { name: "Topování akce" })
    expect(sheet).toHaveTextContent("do 18. 12.")
    expect(sheet).toHaveTextContent("bude akce v seznamech na prvních místech")
    expect(sheet).toHaveTextContent(/před ostatními/)
    expect(sheet).toHaveTextContent(/součást HobbyHub Premium/)
    expect(screen.getByRole("link", { name: /Co všechno premium umí/ })).toBeInTheDocument()

    await user.click(await screen.findByRole("button", { name: /Předplatit za 99\sKč/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
    expect(settlePremiumReturn("SUCCEEDED")?.path).toBe("/")
    expect(peekPremiumReturn("/", "top")).toMatchObject({ outcome: "SUCCEEDED" })
  })
})
