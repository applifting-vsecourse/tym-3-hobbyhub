import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { EventStatistics } from "@/features/event-statistics/components/EventStatistics"

const STATISTICS = {
  views: 138,
  viewsSince: "2026-12-17",
  days: [
    { day: "2026-12-17", views: 4 },
    { day: "2026-12-18", views: 0 },
    { day: "2026-12-19", views: 9 },
  ],
  requested: 12,
  approved: 3,
  cancelled: 1,
}

const answer = (...responses: Response[]) => {
  const fetchMock = vi.fn()
  for (const response of responses) fetchMock.mockResolvedValueOnce(response)
  vi.stubGlobal("fetch", fetchMock)
}

afterEach(() => vi.unstubAllGlobals())

const renderStatistics = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventStatistics
        eventId="e1"
        userId="u1"
        intro={<p>Představení statistik</p>}
      />
    </QueryClientProvider>,
  )

describe("EventStatistics", () => {
  it("shows the opens day by day and the people, and that nobody else sees it", async () => {
    answer(Response.json(STATISTICS))
    const { container } = renderStatistics()

    expect(await screen.findByText("zobrazení od 17. prosince")).toBeInTheDocument()
    expect(screen.getByText("Jen pro vás")).toBeInTheDocument()
    // The member sees what they have it for.
    expect(screen.getByText("Premium")).toBeInTheDocument()
    expect(screen.getByText("Představení statistik")).toBeInTheDocument()
    expect(screen.getByText("138")).toBeInTheDocument()
    expect(screen.getByRole("list", { name: "Zobrazení po dnech" }).children).toHaveLength(3)
    expect(screen.getByText("18. prosince: 0 zobrazení")).toBeInTheDocument()
    expect(container).toHaveTextContent("12 požádalo")
    expect(container).toHaveTextContent("3 dostali místo")
    expect(container).toHaveTextContent("1 se odhlásil")
  })

  it("says so while nobody has opened the event, without an empty chart", async () => {
    answer(Response.json({ ...STATISTICS, views: 0, viewsSince: null, days: [] }))
    renderStatistics()

    expect(await screen.findByText("Akci si zatím nikdo další neotevřel.")).toBeInTheDocument()
    expect(screen.queryByText("Představení statistik")).not.toBeInTheDocument()
    expect(screen.queryByRole("list", { name: "Zobrazení po dnech" })).not.toBeInTheDocument()
  })

  it("can be loaded again after a failure", async () => {
    answer(new Response(null, { status: 500 }), Response.json(STATISTICS))
    renderStatistics()

    expect(await screen.findByText("Statistiky se nepodařilo načíst.")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button"))

    expect(await screen.findByText("138")).toBeInTheDocument()
  })
})
