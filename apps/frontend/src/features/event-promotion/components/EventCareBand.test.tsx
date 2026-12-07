import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { EventCareBand } from "@/features/event-promotion/components/EventCareBand"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get } }))

const START = new Date("2030-01-11T05:30:00Z")

const aState = (recipients: object) => ({
  promotedAt: "2030-01-10T12:00:00.000Z",
  recipients,
  violations: ["ALREADY_PROMOTED"],
  limit: 3,
  remaining: 0,
  periodEndsAt: "2030-02-01T12:00:00.000Z",
  paid: {
    price: { amount: 2900, currency: "CZK" },
    limit: 3,
    remaining: 2,
    violations: ["ALREADY_PROMOTED"],
  },
})

const renderBand = (
  event: { isPromoted: boolean; isTopped: boolean },
  { hasPremium = true, state = aState({ size: "COUNTED", count: 14 }) } = {},
) => {
  get.mockReturnValue({ json: () => Promise.resolve(state) })
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventCareBand
        event={{ id: "e1", startAt: START, ...event }}
        userId="u1"
        hasPremium={hasPremium}
      />
    </QueryClientProvider>,
  )
}

// #334: the main organizer sees what premium did for their event.
describe("EventCareBand", () => {
  beforeEach(() => vi.clearAllMocks())

  it("says whom the promotion reached and that the event is first in the lists", async () => {
    renderBand({ isPromoted: true, isTopped: true })

    // The topping shows at once; whom the promotion reached comes with it.
    expect(await screen.findByText("14")).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: "Tahle akce dostává péči navíc" }),
    ).toBeInTheDocument()
    expect(screen.getByText("lidí z okolí dostalo pozvánku")).toBeInTheDocument()
    expect(screen.getByText(/^propagováno 10\. 1\. 2030$/)).toBeInTheDocument()
    expect(screen.getByText("1.")).toBeInTheDocument()
    expect(screen.getByText("v seznamech akcí")).toBeInTheDocument()
    expect(screen.getByText(/^topováno do 11\. 1\. 2030/)).toBeInTheDocument()
    expect(screen.getByText("vidíte jen vy")).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith("events/e1/promotion")
  })

  // Visibility matrix: a small number is never shown.
  it("never says a number below five", async () => {
    renderBand({ isPromoted: true, isTopped: false }, { state: aState({ size: "FEW" }) })

    expect(await screen.findByText("< 5")).toBeInTheDocument()
    expect(screen.queryByText("v seznamech akcí")).not.toBeInTheDocument()
  })

  it("shows a topping alone, without asking for the promotion", () => {
    renderBand({ isPromoted: false, isTopped: true })

    expect(screen.getByText("v seznamech akcí")).toBeInTheDocument()
    expect(get).not.toHaveBeenCalled()
  })

  it("asks no premium endpoint once premium ended, and keeps the topping", () => {
    renderBand({ isPromoted: true, isTopped: true }, { hasPremium: false })

    expect(screen.getByText("v seznamech akcí")).toBeInTheDocument()
    expect(screen.queryByText("lidí z okolí dostalo pozvánku")).not.toBeInTheDocument()
    expect(get).not.toHaveBeenCalled()
  })

  it("renders nothing for an event without extra care", () => {
    const { container } = renderBand({ isPromoted: false, isTopped: false })

    expect(container).toBeEmptyDOMElement()
  })
})
