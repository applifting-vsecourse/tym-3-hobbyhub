import { StrictMode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { PromotionCheckoutOutcome } from "@/features/event-promotion/components/PromotionCheckoutOutcome"

// #334, ADR-0040: back from the gateway on the event paid for.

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
        <PromotionCheckoutOutcome
          result="signed"
          onHandled={onHandled}
        />
      </QueryClientProvider>
    </StrictMode>,
  )

describe("PromotionCheckoutOutcome", () => {
  it("hands the result over once and says whom the promotion reaches", async () => {
    const fetch = answer(200, {
      outcome: "SUCCEEDED",
      eventId: "e1",
      recipients: { size: "COUNTED", count: 23 },
    })
    const onHandled = vi.fn()
    await renderOutcome(onHandled)

    expect(
      await screen.findByText("Zaplaceno. Akce je propagovaná a pozvánky jdou 23 lidem."),
    ).toBeInTheDocument()
    await waitFor(() => expect(onHandled).toHaveBeenCalledTimes(1))
    const completions = (fetch.mock.calls as unknown as [Request][]).filter(([request]) =>
      request.url.endsWith("/event-promotions/checkout/complete"),
    )
    expect(completions).toHaveLength(1)
  })

  // Visibility matrix: a small number is never shown.
  it("never says a number below five", async () => {
    answer(200, { outcome: "SUCCEEDED", eventId: "e1", recipients: { size: "FEW" } })
    await renderOutcome()

    expect(await screen.findByText(/pozvánky jdou méně než 5 lidem/)).toBeInTheDocument()
  })

  it("says the money is returned when the event could no longer be promoted", async () => {
    answer(200, { outcome: "REFUNDED", eventId: "e1", recipients: null })
    await renderOutcome()

    expect(await screen.findByText(/Peníze vám vracíme/)).toBeInTheDocument()
  })

  it("says the payment was cancelled", async () => {
    answer(200, { outcome: "CANCELLED", eventId: "e1", recipients: null })
    await renderOutcome()

    expect(
      await screen.findByText(/Platbu jste zrušili. Akce není propagovaná/),
    ).toBeInTheDocument()
  })

  it("points to the payment history when the result cannot be verified", async () => {
    answer(400, { statusCode: 400, message: "The payment result is not valid" })
    const onHandled = vi.fn()
    await renderOutcome(onHandled)

    expect(await screen.findByText(/v historii plateb na stránce Premium/)).toBeInTheDocument()
    expect(onHandled).toHaveBeenCalled()
  })
})
