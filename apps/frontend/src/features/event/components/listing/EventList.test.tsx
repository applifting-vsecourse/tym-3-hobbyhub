import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import { EventList } from "@/features/event/components/listing/EventList"

// Rows link to the detail; the router itself is not under test here.
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    params,
    children,
    ...props
  }: {
    params: { eventId: string }
    children: React.ReactNode
    className?: string
  }) => (
    <a
      href={`/events/${params.eventId}`}
      {...props}
    >
      {children}
    </a>
  ),
}))

const NOW = new Date(2026, 9, 22, 8, 0)

const event = (overrides: Partial<EventListItem> = {}): EventListItem => ({
  id: "e1",
  title: "Čtvrteční florbal",
  imageUrl: null,
  startAt: new Date(2026, 9, 22, 19, 0),
  endAt: new Date(2026, 9, 22, 21, 0),
  venueType: "PLACE",
  isAddressPublic: true,
  placeName: "ZŠ Kobylisy",
  district: "Praha 8",
  city: "Praha",
  level: "Pokročilí",
  latitude: 50.1297,
  longitude: 14.4421,
  approximateRadiusM: null,
  distanceKm: null,
  activity: { id: "a1", name: "Florbal", icon: "florbal" },
  minParticipants: 8,
  maxParticipants: 10,
  takenCount: 7,
  organizerName: "Jana Nováková",
  group: null,
  contributionAmount: null,
  isPromoted: false,
  isTopped: false,
  ...overrides,
})

describe("EventList", () => {
  it("shows day, time, activity, title, approximate place and free seats in a row", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event()]}
        total={1}
        now={NOW}
      />,
    )

    expect(screen.queryByRole("heading", { name: "Dnes" })).not.toBeInTheDocument()
    expect(screen.getByText("Dnes")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Čtvrteční florbal" })).toBeInTheDocument()
    expect(screen.getByText("19:00")).toBeInTheDocument()
    expect(screen.getByText("Florbal · ZŠ Kobylisy, Praha 8 · Pokročilí")).toBeInTheDocument()
    expect(screen.getByText("1 akce")).toBeInTheDocument()
    // Free seats count up to the capacity (10), whatever is missing to the minimum (8).
    expect(screen.getByText("Poslední 3 místa")).toBeInTheDocument()
    expect(screen.queryByText(/chybí/)).not.toBeInTheDocument()
  })

  // Topping is paid promotion, marked with the same crown.
  it("marks a topped event as promoted, and only that one", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event({ isTopped: true }), event({ id: "e2", title: "Jiná akce" })]}
        total={2}
        now={NOW}
      />,
    )

    expect(screen.getAllByText("Propagovaná akce")).toHaveLength(1)
  })

  // On a large screen the row also says who runs the event and what it costs.
  it("says who runs the event and what a seat costs", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[
          event(),
          event({
            id: "e2",
            group: { id: "g1", name: "Florbal Kobylisy" },
            contributionAmount: 80,
          }),
        ]}
        total={2}
        now={NOW}
      />,
    )

    expect(screen.getByText("Pořádá Jana Nováková · Zdarma")).toBeInTheDocument()
    expect(screen.getByText("Pořádá Florbal Kobylisy · 80 Kč")).toBeInTheDocument()
  })

  // Paid promotion is labelled wherever the event is listed (visibility matrix).
  it("marks a promoted event with a crown after its title, and only that one", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event({ isPromoted: true }), event({ id: "e2", title: "Volejbal" })]}
        total={2}
        now={NOW}
      />,
    )

    expect(
      screen.getByRole("heading", { name: "Čtvrteční florbal Propagovaná akce" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Volejbal" })).toBeInTheDocument()
  })

  it("lists events nearest first with their distance and day, without day headings", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[
          event({ id: "near", title: "Blízká akce", distanceKm: 2.34 }),
          event({
            id: "far",
            title: "Daleká akce",
            distanceKm: 186,
            startAt: new Date(2026, 9, 23, 18, 0),
          }),
        ]}
        total={2}
        now={NOW}
      />,
    )

    expect(screen.queryByRole("heading", { name: "Dnes" })).not.toBeInTheDocument()
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Blízká akce", "Daleká akce"])
    expect(screen.getByText("2,3 km")).toBeInTheDocument()
    expect(screen.getByText("186 km")).toBeInTheDocument()
    expect(screen.getByText("Dnes")).toBeInTheDocument()
    expect(screen.getByText("Zítra")).toBeInTheDocument()
    expect(screen.getByText("19:00")).toBeInTheDocument()
    expect(screen.getByText("18:00")).toBeInTheDocument()
  })

  it("highlights the row of the event that is open on the map", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event({ id: "e1" }), event({ id: "e2", title: "Jiná akce" })]}
        total={2}
        selectedId="e2"
        now={NOW}
      />,
    )

    expect(screen.getByRole("link", { name: /Jiná akce/ })).toHaveAttribute("aria-current", "true")
    expect(screen.getByRole("link", { name: /Čtvrteční florbal/ })).not.toHaveAttribute(
      "aria-current",
    )
  })

  it("links a row to the event detail", () => {
    render(
      <EventList
        events={[event()]}
        total={1}
        activityLabel={(activity) => activity.name}
        now={NOW}
      />,
    )

    expect(screen.getByRole("link", { name: /Čtvrteční florbal/ })).toHaveAttribute(
      "href",
      "/events/e1",
    )
  })

  it("shows the event's photo in its row", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event({ imageUrl: "https://example.com/florbal.jpg" })]}
        total={1}
        now={NOW}
      />,
    )

    const row = screen.getByRole("link", { name: /Čtvrteční florbal/ })
    expect(row.querySelectorAll('img[src="https://example.com/florbal.jpg"]')).toHaveLength(1)
  })

  it("shows the activity's icon in place of a missing photo", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event({ imageUrl: null })]}
        total={1}
        now={NOW}
      />,
    )

    const row = screen.getByRole("link", { name: /Čtvrteční florbal/ })
    expect(row.querySelector("img")).toBeNull()
    expect(row.querySelector("svg")).not.toBeNull()
  })

  it("tells a full event from one with the minimum reached", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event({ takenCount: 8 }), event({ id: "e2", takenCount: 10 })]}
        total={2}
        now={NOW}
      />,
    )

    expect(screen.getByText("Poslední 2 místa")).toBeInTheDocument()
    expect(screen.getByText("Plno")).toBeInTheDocument()
    expect(screen.queryByText("minimum splněno")).not.toBeInTheDocument()
  })

  // The list keeps an event until it ends, but nobody can join it any more.
  it("offers no seats on an event that has started", () => {
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[event({ startAt: new Date(2026, 9, 22, 7, 0) })]}
        total={1}
        now={NOW}
      />,
    )

    expect(screen.getByText("Probíhá")).toBeInTheDocument()
    expect(screen.queryByText(/míst/)).not.toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Obsazeno 7 z 10" })).toBeInTheDocument()
  })

  it("shows the total and loads more on request", async () => {
    const onLoadMore = vi.fn()
    render(
      <EventList
        events={[event()]}
        total={45}
        hasMore
        onLoadMore={onLoadMore}
        activityLabel={(activity) => activity.name}
        now={NOW}
      />,
    )

    expect(screen.getByText("45 akcí")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Načíst další" }))
    expect(onLoadMore).toHaveBeenCalled()
  })

  it("keeps the loaded events when a later page fails", async () => {
    const onLoadMore = vi.fn()
    render(
      <EventList
        events={[event()]}
        total={45}
        hasMore
        error={new Error("Network down")}
        onLoadMore={onLoadMore}
        activityLabel={(activity) => activity.name}
        now={NOW}
      />,
    )

    expect(screen.getByRole("heading", { name: "Čtvrteční florbal" })).toBeInTheDocument()
    expect(screen.getByText("Network down")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Načíst znovu" }))
    expect(onLoadMore).toHaveBeenCalled()
  })

  it("explains an empty list", () => {
    render(
      <EventList
        events={[]}
        total={0}
        activityLabel={(activity) => activity.name}
      />,
    )

    expect(screen.getByText(/nejsou žádné nadcházející akce/)).toBeInTheDocument()
  })

  it("says nothing matches when a filter is on, and lets the filters go", async () => {
    const onClearFilters = vi.fn()
    render(
      <EventList
        events={[]}
        total={0}
        activityLabel={(activity) => activity.name}
        isFiltered
        onClearFilters={onClearFilters}
      />,
    )

    expect(screen.getByRole("heading", { name: "Nic nenalezeno" })).toBeInTheDocument()
    expect(screen.queryByText(/nejsou žádné nadcházející akce/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Vymazat filtry" }))
    expect(onClearFilters).toHaveBeenCalled()
  })

  it("offers a reload when loading fails", async () => {
    const onReload = vi.fn()
    render(
      <EventList
        activityLabel={(activity) => activity.name}
        events={[]}
        total={0}
        error={new Error("Network down")}
        onReload={onReload}
      />,
    )

    expect(screen.getByText("Network down")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Načíst znovu" }))
    expect(onReload).toHaveBeenCalled()
  })
})
