import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { PromotionsOverview } from "@/features/promotion/components/PromotionsOverview"

// #298, ADR-0034: the promotions on the Premium page.

afterEach(() => {
  vi.unstubAllGlobals()
})

const answer = (status: number, body: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    ),
  )

const renderOverview = () =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PromotionsOverview userId="u1" />
    </QueryClientProvider>,
  )

describe("PromotionsOverview", () => {
  it("counts the month and lists the events topped now", async () => {
    answer(200, {
      allowance: { limit: 3, used: 1, remaining: 2, renewsAt: "2030-02-10T00:00:00.000Z" },
      events: [{ id: "e1", title: "Čtvrteční florbal", startAt: "2030-01-20T18:00:00.000Z" }],
    })
    await renderOverview()

    expect(await screen.findByText(/Tento měsíc jste využili 1 ze 3 topování/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Čtvrteční florbal" })).toHaveAttribute(
      "href",
      "/events/e1",
    )
  })

  it("says nothing is topped, and that topping comes with premium", async () => {
    answer(200, { allowance: null, events: [] })
    await renderOverview()

    expect(await screen.findByText(/Topování je součástí Premium/)).toBeInTheDocument()
    expect(screen.getByText("Žádnou akci právě netopujete.")).toBeInTheDocument()
  })

  it("offers a retry when it cannot load", async () => {
    answer(500, {})
    await renderOverview()

    expect(await screen.findByText("Topování se nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
  })
})
