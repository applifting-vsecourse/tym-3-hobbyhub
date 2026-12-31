import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import { RecentPayments } from "@/features/premium/components/payments/RecentPayments"

afterEach(() => {
  vi.unstubAllGlobals()
})

const PAID = {
  id: "p1",
  number: "HH-2026-0000P1",
  type: "INITIAL",
  status: "SUCCEEDED",
  amount: 9900,
  currency: "CZK",
  periodStart: "2026-12-30T12:00:00.000Z",
  periodEnd: "2027-01-30T12:00:00.000Z",
  decidedAt: "2026-12-30T12:00:00.000Z",
  cardLast4: "4242",
  event: null,
}

/** Answers once with the payments, then the server is down. */
const renderThenFail = async (items: unknown[]) => {
  const answers = [
    new Response(JSON.stringify({ items, total: items.length, years: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  ]
  const fetchMock = vi.fn(() =>
    Promise.resolve(answers.shift() ?? new Response("{}", { status: 500 })),
  )
  vi.stubGlobal("fetch", fetchMock)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await renderWithRouter(
    <QueryClientProvider client={client}>
      <RecentPayments isHiddenWhenEmpty />
      <p>Konec stránky</p>
    </QueryClientProvider>,
  )
  await waitFor(() =>
    expect(client.getQueryState(premiumKeys.recentPayments())?.status).toBe("success"),
  )
  await client.invalidateQueries({ queryKey: premiumKeys.payments() })
  await waitFor(() =>
    expect(client.getQueryState(premiumKeys.recentPayments())?.status).toBe("error"),
  )
}

describe("RecentPayments", () => {
  it("keeps the payments when reading them again fails", async () => {
    await renderThenFail([PAID])

    expect(screen.getByRole("button", { name: /Předplatné na měsíc/ })).toBeInTheDocument()
    expect(screen.queryByText("Platby se nepodařilo načíst.")).not.toBeInTheDocument()
  })

  it("stays hidden for someone who never paid, whatever happens later", async () => {
    await renderThenFail([])

    expect(screen.getByText("Konec stránky")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Platby" })).not.toBeInTheDocument()
  })
})
