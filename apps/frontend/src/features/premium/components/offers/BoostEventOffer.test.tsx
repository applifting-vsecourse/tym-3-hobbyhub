import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { goTo } from "@/lib/redirect"
import { renderWithRouter } from "@/test/renderWithRouter"

import { BoostEventOffer } from "@/features/premium/components/offers/BoostEventOffer"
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

describe("BoostEventOffer", () => {
  it("offers promoting and topping in one sheet, and comes back to choose", async () => {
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
        <BoostEventOffer />
      </QueryClientProvider>,
    )

    await user.click(screen.getByRole("button", { name: "Zviditelnit akci (funkce Premium)" }))

    const sheet = await screen.findByRole("dialog", { name: "Zviditelnit akci" })
    expect(sheet).toHaveTextContent("3 propagace měsíčně: pozvánku může dostat až 50 lidí z okolí")
    expect(sheet).toHaveTextContent("3 topování měsíčně: v seznamech bude akce mezi prvními")
    expect(sheet).toHaveTextContent(/součást HobbyHub Premium/)
    expect(screen.getByRole("link", { name: /Co všechno premium umí/ })).toBeInTheDocument()

    await user.click(await screen.findByRole("button", { name: /Předplatit za 99\sKč/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
    expect(settlePremiumReturn("SUCCEEDED")?.path).toBe("/")
    expect(peekPremiumReturn("/", "boost")).toMatchObject({ outcome: "SUCCEEDED" })
  })
})
