import type { ComponentProps } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Heart } from "lucide-react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { goTo } from "@/lib/redirect"
import { renderWithRouter } from "@/test/renderWithRouter"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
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
}

const server = (checkout: () => Response) =>
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname
      if (request.method === "GET" && path.endsWith("/subscription")) {
        return Promise.resolve(json(200, NONE))
      }
      if (request.method === "POST" && path.endsWith("/subscription/checkout")) {
        return Promise.resolve(checkout())
      }
      return Promise.resolve(json(404, {}))
    }),
  )

const renderSheet = (props: Partial<ComponentProps<typeof PremiumOfferSheet>> = {}) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PremiumOfferSheet
        isOpen
        onOpenChange={() => undefined}
        feature="private"
        title="Soukromá akce"
        figure="Jen pro zvané"
        text="uvidí ji jen lidé se zvacím odkazem"
        facts={[{ icon: Heart, text: "Akce nebude v seznamu." }]}
        {...props}
      />
    </QueryClientProvider>,
  )

beforeEach(() => {
  vi.mocked(goTo).mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe("PremiumOfferSheet", () => {
  it("says what the feature does and what premium costs", async () => {
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    await renderSheet()

    expect(screen.getByText("Jen pro zvané")).toBeInTheDocument()
    expect(screen.getByText("Akce nebude v seznamu.")).toBeInTheDocument()
    expect(screen.getByText("Aplikace bude bez reklam.")).toBeInTheDocument()
    expect(
      await screen.findByRole("button", { name: /Předplatit za 99\sKč měsíčně/ }),
    ).toBeInTheDocument()
    expect(screen.getByText(/součást HobbyHub Premium za 99\sKč měsíčně/)).toBeInTheDocument()
  })

  it("opens everything premium offers in a new window, keeping this page", async () => {
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    await renderSheet()

    const more = screen.getByRole("link", { name: /Co všechno premium umí/ })
    expect(more).toHaveAttribute("href", "/premium")
    expect(more).toHaveAttribute("target", "_blank")
    expect(more).toHaveAccessibleName(/otevře se v novém okně/)
  })

  it("goes to the payment and remembers the way back with the draft", async () => {
    const user = userEvent.setup()
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    const onLeave = vi.fn()
    await renderSheet({ getDraft: () => ({ title: "Volejbal" }), onLeave })

    await user.click(await screen.findByRole("button", { name: /Předplatit za 99\sKč/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
    expect(onLeave).toHaveBeenCalledTimes(1)
    expect(settlePremiumReturn("SUCCEEDED")?.path).toBe("/")
    expect(peekPremiumReturn("/", "private")).toMatchObject({ draft: { title: "Volejbal" } })
  })

  it("goes to the payment from a gold button too, with the price still said", async () => {
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    await renderSheet({ goldLabel: "Hlídat obě s Premium" })

    expect(await screen.findByText(/HobbyHub Premium za 99\sKč měsíčně/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Předplatit/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Hlídat obě s Premium" }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
  })

  it("is called by the whole sentence when the title and the figure make one", async () => {
    server(() => json(500, {}))
    await renderSheet({ title: "Máte vypsané", figure: "3 akce ze 3", isFigureInTitle: true })

    expect(screen.getByRole("dialog", { name: "Máte vypsané 3 akce ze 3" })).toBeInTheDocument()
  })

  it("says so when the payment cannot start", async () => {
    const user = userEvent.setup()
    server(() => json(500, {}))
    await renderSheet()

    await user.click(await screen.findByRole("button", { name: /Předplatit za 99\sKč/ }))

    expect(await screen.findByText(/Platbu se nepodařilo zahájit/)).toBeInTheDocument()
    expect(goTo).not.toHaveBeenCalled()
  })
})
