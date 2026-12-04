import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { EventToppingUsage } from "@/features/event-topping/components/EventToppingUsage"

// #298, ADR-0036: the toppings on the Premium page.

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

const renderUsage = () =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventToppingUsage userId="u1" />
    </QueryClientProvider>,
  )

describe("EventToppingUsage", () => {
  it("counts what is left of the month and lists the events topped now", async () => {
    answer(200, {
      allowance: { limit: 3, used: 1, remaining: 2, renewsAt: "2030-02-10T00:00:00.000Z" },
      events: [
        {
          id: "e1",
          title: "Čtvrteční florbal",
          startAt: "2030-01-20T18:00:00.000Z",
          isPaidTopping: false,
        },
        {
          id: "e2",
          title: "Páteční volejbal",
          startAt: "2030-01-21T18:00:00.000Z",
          isPaidTopping: true,
        },
      ],
      price: { amount: 2900, currency: "CZK" },
    })
    await renderUsage()

    expect(await screen.findByText(/vám zbývají 2 topování z 3/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Čtvrteční florbal/ })).toHaveAttribute(
      "href",
      "/events/e1",
    )
    // #299: one bought over the monthly limit says so.
    expect(screen.getByRole("link", { name: /Páteční volejbal/ })).toHaveTextContent(/Zaplacené/)
    expect(screen.getByRole("link", { name: /Čtvrteční florbal/ })).not.toHaveTextContent(
      /Zaplacené/,
    )
  })

  it("says when nothing is topped", async () => {
    answer(200, {
      allowance: { limit: 3, used: 0, remaining: 3, renewsAt: "2030-02-10T00:00:00.000Z" },
      events: [],
      price: { amount: 2900, currency: "CZK" },
    })
    await renderUsage()

    expect(await screen.findByText(/Žádnou akci právě netopujete/)).toBeInTheDocument()
  })

  it("offers a retry when it cannot load", async () => {
    answer(500, {})
    await renderUsage()

    expect(await screen.findByText("Využití topování se nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
  })
})
