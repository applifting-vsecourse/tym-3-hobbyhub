import { StrictMode } from "react"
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

  it("points to the payment history when the result cannot be verified", async () => {
    answer(400, { statusCode: 400, message: "The payment result is not valid" })
    const onHandled = vi.fn()
    await renderOutcome(onHandled)

    expect(await screen.findByText(/v historii plateb na stránce Premium/)).toBeInTheDocument()
    expect(onHandled).toHaveBeenCalled()
  })
})
