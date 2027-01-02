import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { anUpcoming } from "@/features/event/components/my-events/myEventsFixtures"
import { MyUpcomingEvents } from "@/features/event/components/my-events/MyUpcomingEvents"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get },
}))

const NOW = new Date(2030, 0, 10, 12, 0)

const upcoming = (id: string, title: string, day: number, overrides: object = {}) => {
  const item = anUpcoming({
    id,
    title,
    startAt: new Date(2030, 0, day, 18, 0),
    endAt: new Date(2030, 0, day, 20, 0),
  })
  return { ...item, ...overrides }
}

// As the server sends it: dates as text.
const respond = (items: object[]) =>
  get.mockImplementation(() => ({
    json: () =>
      Promise.resolve(
        JSON.parse(JSON.stringify({ items, total: items.length, nextOffset: null })) as unknown,
      ),
  }))

const renderPanel = () =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MyUpcomingEvents
        userId="u1"
        now={NOW}
      />
    </QueryClientProvider>,
  )

beforeEach(() => get.mockReset())

describe("MyUpcomingEvents", () => {
  it("lists the events ahead with a seat or organized, soonest first", async () => {
    const mine = upcoming("e1", "Můj florbal", 11, { status: "HOST" })
    respond([
      // Kept for a while, so one has ended since.
      upcoming("e4", "Už proběhlo", 2),
      { ...mine, event: { ...mine.event, isPromoted: true } },
      upcoming("e3", "Čeká na schválení", 12, { status: "PENDING" }),
      upcoming("e2", "Volejbal", 14),
    ])
    await renderPanel()

    const items = await screen.findAllByRole("listitem")
    expect(items.map((item) => within(item).getByRole("link").textContent)).toEqual([
      expect.stringContaining("Můj florbal"),
      expect.stringContaining("Volejbal"),
    ])
    expect(items[0]).toHaveTextContent("Pořádáte")
    // The crown says it in words to a screen reader.
    expect(items[0]).toHaveTextContent("Propagovaná akce")
    expect(items[1]).not.toHaveTextContent("Propagovaná akce")
    expect(screen.getByRole("link", { name: "Všechny moje akce" })).toHaveAttribute(
      "href",
      "/my-events",
    )
  })

  it("says there is nothing ahead and where to find something", async () => {
    respond([upcoming("e4", "Už proběhlo", 2)])
    await renderPanel()

    expect(await screen.findByText("Zatím nikam nejdete a nic nepořádáte.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Najít akci" })).toHaveAttribute("href", "/events")
  })

  it("says when the events could not be loaded and lets them be retried", async () => {
    get.mockImplementation(() => ({ json: () => Promise.reject(new Error("down")) }))
    await renderPanel()

    expect(await screen.findByText("Akce se nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
  })
})
