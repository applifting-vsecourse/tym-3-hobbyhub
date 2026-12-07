import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { EventPromotionUsage } from "@/features/event-promotion/components/EventPromotionUsage"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get } }))

const renderUsage = (usage: object) => {
  get.mockReturnValue({ json: () => Promise.resolve(usage) })
  return renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventPromotionUsage userId="u1" />
    </QueryClientProvider>,
  )
}

const base = { limit: 3, paidRemaining: 3, periodEndsAt: "2030-02-01T12:00:00.000Z" }

describe("EventPromotionUsage (#300)", () => {
  beforeEach(() => vi.clearAllMocks())

  it("says what is left and leads to the promoted events", async () => {
    await renderUsage({
      ...base,
      remaining: 1,
      promotions: [
        {
          eventId: "e1",
          eventTitle: "Malá kopaná",
          promotedAt: "2030-01-10T12:00:00.000Z",
          recipients: { size: "COUNTED", count: 7 },
          // #334: bought over the monthly limit.
          isPaid: true,
        },
        {
          eventId: "e2",
          eventTitle: "Ranní běh",
          promotedAt: "2030-01-09T12:00:00.000Z",
          recipients: { size: "FEW", count: null },
          isPaid: false,
        },
      ],
    })

    expect(
      await screen.findByText("Do 1. února 2030 vám zbývá 1 propagace z 3."),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /Malá kopaná.*7 pozvaných · Zaplacená/ }),
    ).toHaveAttribute("href", "/events/e1")
    expect(
      screen.getByRole("link", { name: /Ranní běh.*méně než 5 pozvaných$/ }),
    ).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith("event-promotions/mine")
  })

  it("says so when nothing was promoted yet", async () => {
    await renderUsage({ ...base, remaining: 3, promotions: [] })

    expect(await screen.findByText(/Zatím jste tento měsíc/)).toBeInTheDocument()
  })

  it("offers another try when it does not load", async () => {
    await renderUsage({ nonsense: true })

    expect(await screen.findByText("Využití propagací se nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
  })
})
