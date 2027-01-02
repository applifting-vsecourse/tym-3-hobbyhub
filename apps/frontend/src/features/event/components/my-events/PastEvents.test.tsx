import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { PastEvent } from "@/features/event/api/myEventsSchemas"
import { aPast, NOW } from "@/features/event/components/my-events/myEventsFixtures"
import { PastEvents } from "@/features/event/components/my-events/PastEvents"

const renderHistory = (events: PastEvent[], isFiltered = false) =>
  renderWithRouter(
    <PastEvents
      events={events}
      now={NOW}
      isFiltered={isFiltered}
      activityLabel={(activity) => activity.name}
    />,
  )

const headings = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)

const august = { startAt: new Date(2026, 7, 5, 18, 0), endAt: new Date(2026, 7, 5, 20, 0) }

describe("PastEvents", () => {
  it("groups the events by month and says how each ended", async () => {
    await renderHistory([
      aPast({ id: "a", title: "Byl jsem" }),
      aPast({ id: "b", title: "Moje" }, { isHost: true, status: null }),
      aPast({ id: "c", title: "Zrušil" }, { isHost: true, status: null, isEventCancelled: true }),
      aPast({ id: "d", title: "Nevzali", ...august }, { status: "REJECTED" }),
      aPast({ id: "e", title: "Mlčeli", ...august }, { status: "PENDING" }),
    ])

    expect(headings()).toEqual(["září 2026", "srpen 2026"])
    const row = (title: string) => within(screen.getByRole("link", { name: new RegExp(title) }))
    expect(row("Byl jsem").getByText("Účast")).toBeInTheDocument()
    expect(row("Moje").getByText("Pořádáno")).toBeInTheDocument()
    expect(row("Zrušil").getByText("Akce zrušena")).toBeInTheDocument()
    expect(row("Nevzali").getByText("Zamítnuto")).toBeInTheDocument()
    expect(row("Mlčeli").getByText("Bez odpovědi")).toBeInTheDocument()
  })

  // Turned down or signed off, it may still be ahead: its seats are not for them.
  it("offers no seats and leaves the year to the heading", async () => {
    await renderHistory([
      aPast(
        { startAt: new Date(2027, 0, 12, 18, 0), endAt: new Date(2027, 0, 12, 20, 0) },
        { status: "REJECTED" },
      ),
    ])

    expect(headings()).toEqual(["leden 2027"])
    expect(screen.getByText("12. 1.")).toBeInTheDocument()
    expect(screen.queryByText(/míst/)).not.toBeInTheDocument()
  })

  const toRate = [
    aPast({ id: "old", title: "Starší", ...august }),
    aPast({ id: "a", title: "Hodnotím organizátora" }, { canRateOrganizer: true }),
    aPast(
      { id: "b", title: "Hodnotím lidi" },
      { isHost: true, status: null, participantsToRate: 4 },
    ),
  ]

  it("puts what is still to rate on top, once, with the way to it", async () => {
    await renderHistory(toRate)

    expect(headings()).toEqual(["Ještě ohodnoťte", "srpen 2026"])
    expect(screen.getByRole("link", { name: "Ohodnotit organizátora" })).toHaveAttribute(
      "href",
      "/events/a/ratings",
    )
    expect(screen.getByRole("link", { name: "Ohodnotit 4 účastníky" })).toHaveAttribute(
      "href",
      "/events/b/ratings",
    )
  })

  it("leaves everything in its month while the person looks for something", async () => {
    await renderHistory(toRate, true)

    expect(headings()).toEqual(["srpen 2026", "září 2026"])
    expect(screen.getByRole("link", { name: "Ohodnotit organizátora" })).toBeInTheDocument()
  })
})
