import { StrictMode, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { ToppingCheckoutOutcome } from "@/features/event-topping/components/ToppingCheckoutOutcome"

// #299, ADR-0038: back from the gateway on the event paid for.

afterEach(() => {
  vi.unstubAllGlobals()
})

const answer = (status: number, body: unknown) => {
  const fetch = vi.fn(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  )
  vi.stubGlobal("fetch", fetch)
  return fetch
}

// As on the event's page: handing the result over drops it from the address.
function PageWithResult() {
  const [checkout, setCheckout] = useState<string | undefined>("signed")
  return (
    <>
      <p>{checkout ? "address has result" : "address is clean"}</p>
      <ToppingCheckoutOutcome
        result={checkout}
        onHandled={() => setCheckout(undefined)}
      />
    </>
  )
}

const renderOutcome = (onHandled = vi.fn()) =>
  renderWithRouter(
    <StrictMode>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToppingCheckoutOutcome
          result="signed"
          onHandled={onHandled}
        />
      </QueryClientProvider>
    </StrictMode>,
  )

describe("ToppingCheckoutOutcome", () => {
  it("hands the result over once and says the event is topped", async () => {
    const fetch = answer(200, { outcome: "SUCCEEDED", eventId: "e1" })
    const onHandled = vi.fn()
    await renderOutcome(onHandled)

    expect(
      await screen.findByText("Zaplaceno. Akce je topovaná až do svého začátku."),
    ).toBeInTheDocument()
    await waitFor(() => expect(onHandled).toHaveBeenCalledTimes(1))
    const completions = (fetch.mock.calls as unknown as [Request][]).filter(([request]) =>
      request.url.endsWith("/event-toppings/checkout/complete"),
    )
    expect(completions).toHaveLength(1)
  })

  // Review of #340: the message went with the result dropped from the address.
  it("keeps saying what came of it once the result is gone from the address", async () => {
    answer(200, { outcome: "FAILED", eventId: "e1" })
    await renderWithRouter(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <PageWithResult />
      </QueryClientProvider>,
    )

    expect(await screen.findByText("address is clean")).toBeInTheDocument()
    expect(screen.getByText(/Platba neprošla, akce není topovaná/)).toBeInTheDocument()
  })

  it("shows nothing without a result", async () => {
    const fetch = answer(200, {})
    await renderWithRouter(
      <QueryClientProvider client={new QueryClient()}>
        <ToppingCheckoutOutcome
          result={undefined}
          onHandled={vi.fn()}
        />
      </QueryClientProvider>,
    )

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it("says the money is returned when the event could no longer be topped", async () => {
    answer(200, { outcome: "REFUNDED", eventId: "e1" })
    await renderOutcome()

    expect(await screen.findByText(/Peníze vám vracíme/)).toBeInTheDocument()
  })

  it("says the card was declined", async () => {
    answer(200, { outcome: "FAILED", eventId: "e1" })
    await renderOutcome()

    expect(await screen.findByText(/Platba neprošla, akce není topovaná/)).toBeInTheDocument()
  })

  it("points to the toppings on the Premium page when the result cannot be verified", async () => {
    answer(400, { statusCode: 400, message: "The payment result is not valid" })
    const onHandled = vi.fn()
    await renderOutcome(onHandled)

    expect(await screen.findByText(/na stránce Premium v přehledu topování/)).toBeInTheDocument()
    expect(onHandled).toHaveBeenCalled()
  })
})
