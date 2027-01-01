import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { PremiumWelcome } from "@/features/premium/components/membership/PremiumWelcome"
import type { PremiumOfferFeature } from "@/features/premium/lib/premiumReturn"

const MEMBER = {
  isPremium: true,
  status: "ACTIVE",
  currentPeriodStart: "2030-01-15T12:00:00.000Z",
  currentPeriodEnd: "2030-02-15T12:00:00.000Z",
  cancelAtPeriodEnd: false,
  cardLast4: "4242",
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [],
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json(MEMBER))),
  )
})
afterEach(() => vi.unstubAllGlobals())

const renderWelcome = (feature: PremiumOfferFeature | null) => {
  const onContinue = vi.fn()
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PremiumWelcome
        isOpen
        name="Honza_K"
        feature={feature}
        onContinue={onContinue}
      />
    </QueryClientProvider>,
  )
  return onContinue
}

describe("PremiumWelcome", () => {
  it("greets the new member by name and says until when premium runs", async () => {
    renderWelcome(null)

    expect(await screen.findByRole("dialog")).toHaveTextContent("Honza_K")
    expect(await screen.findByText(/15. února 2030/)).toBeInTheDocument()
  })

  it("leads on to what they were buying premium for", async () => {
    const onContinue = renderWelcome("repeat")
    await userEvent.click(await screen.findByRole("button", { name: /akci/i }))

    expect(onContinue).toHaveBeenCalledOnce()
  })

  it("leads there when it is closed too", async () => {
    const onContinue = renderWelcome("boost")
    await screen.findByRole("dialog")
    await userEvent.keyboard("{Escape}")

    expect(onContinue).toHaveBeenCalledOnce()
  })
})
