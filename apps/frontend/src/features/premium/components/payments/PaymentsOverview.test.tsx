import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { PaymentsOverview } from "@/features/premium/components/payments/PaymentsOverview"

const PAID = {
  id: "p1",
  number: "HH-2026-0000P1",
  type: "INITIAL",
  status: "SUCCEEDED",
  amount: 9900,
  currency: "CZK",
  periodStart: "2026-12-12T12:00:00.000Z",
  periodEnd: "2027-01-12T12:00:00.000Z",
  decidedAt: "2026-12-12T12:00:00.000Z",
  cardLast4: "4242",
  event: null,
}

const MEMBER = {
  isPremium: true,
  status: "ACTIVE",
  currentPeriodStart: "2026-12-12T12:00:00.000Z",
  currentPeriodEnd: "2027-01-12T12:00:00.000Z",
  cancelAtPeriodEnd: false,
  cardLast4: "4242",
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [],
}

const renderOverview = (subscription: unknown, items: unknown[] = [PAID]) => {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) =>
      Promise.resolve(
        request.url.includes("/payments")
          ? Response.json({
              items,
              total: items.length,
              years: items.length > 0 ? [2026] : [],
            })
          : subscription === null
            ? new Response("{}", { status: 500 })
            : Response.json(subscription),
      ),
    ),
  )
  return renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PaymentsOverview
        filter={{}}
        onFilterChange={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

const manage = () => screen.findByRole("link", { name: "Spravovat předplatné" })

describe("PaymentsOverview", () => {
  it("shows a member the next payment above the history", async () => {
    await renderOverview(MEMBER)

    expect(await screen.findByText("Další platba 12. ledna 2027")).toBeInTheDocument()
    expect(await manage()).toHaveAttribute("href", "/premium")
    expect(screen.getByRole("heading", { name: "Historie plateb" })).toBeInTheDocument()
    expect(await screen.findByRole("button", { name: /Předplatné na měsíc/ })).toBeInTheDocument()
  })

  it("says what becomes of a cancelled subscription", async () => {
    await renderOverview({ ...MEMBER, cancelAtPeriodEnd: true })

    expect(
      await screen.findByText(/Premium vám zůstane do 12\. ledna 2027, další měsíc se už nestrhne/),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Další platba/)).not.toBeInTheDocument()
  })

  it("keeps the history for someone whose premium ended", async () => {
    await renderOverview({
      ...MEMBER,
      isPremium: false,
      status: "EXPIRED",
      currentPeriodEnd: "2026-12-12T12:00:00.000Z",
    })

    expect(await screen.findByText("Premium vám skončilo 12. prosince 2026.")).toBeInTheDocument()
    expect(await manage()).toBeInTheDocument()
    expect(await screen.findByRole("button", { name: /Předplatné na měsíc/ })).toBeInTheDocument()
  })

  it("tells someone who never paid what would be here", async () => {
    await renderOverview(
      { ...MEMBER, isPremium: false, status: "NONE", currentPeriodEnd: null, cardLast4: null },
      [],
    )

    expect(await screen.findByText(/Zatím jste nic nezaplatili/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Co umí Premium" })).toHaveAttribute("href", "/premium")
    expect(screen.queryByRole("link", { name: "Spravovat předplatné" })).not.toBeInTheDocument()
  })

  it("shows the history even when the subscription cannot be loaded", async () => {
    await renderOverview(null)

    expect(await screen.findByRole("button", { name: /Předplatné na měsíc/ })).toBeInTheDocument()
    expect(await manage()).toBeInTheDocument()
  })
})
