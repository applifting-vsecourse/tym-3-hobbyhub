import { act, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import type { InterestedEvent, MyApplication } from "@/features/event/api/myEventsSchemas"
import type { ApplicationAction } from "@/features/event/components/my-events/applicationAction"
import {
  MyEventsOverview,
  type MyEventsList,
} from "@/features/event/components/my-events/MyEventsOverview"
import type { MyEventsTab } from "@/features/event/components/my-events/MyEventsOverview/myEventsTab"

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
  level: null,
  latitude: null,
  longitude: null,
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

const list = <T,>(items: T[], overrides: Partial<MyEventsList<T>> = {}): MyEventsList<T> => ({
  items,
  total: items.length,
  isLoading: false,
  error: null,
  hasMore: false,
  isLoadingMore: false,
  onLoadMore: vi.fn(),
  onReload: vi.fn(),
  onRetry: vi.fn(),
  ...overrides,
})

type Options = {
  tab?: MyEventsTab
  interested?: MyEventsList<InterestedEvent>
  onRemoveInterest?: (event: InterestedEvent) => void
  onToggleWatch?: (event: InterestedEvent, shouldWatch: boolean) => void
  isFiltered?: boolean
  onClearFilters?: () => void
  onApplicationAction?: (action: ApplicationAction, application: MyApplication) => void
}

// Through a router: the tabs and the rows are links.
const renderOverview = (
  applications: MyEventsList<MyApplication> = list([]),
  hosted: MyEventsList<
    EventListItem & {
      isHidden?: boolean
      participantsToRate?: number
      visibility?: "PUBLIC" | "GROUP_ONLY" | "PRIVATE"
    }
  > = list([]),
  {
    tab = "applications",
    interested = list([]),
    onRemoveInterest,
    onToggleWatch,
    isFiltered = false,
    onClearFilters,
    onApplicationAction,
  }: Options = {},
) =>
  renderWithRouter(
    <MyEventsOverview
      applications={applications}
      hosted={hosted}
      interested={interested}
      onRemoveInterest={onRemoveInterest}
      onToggleWatch={onToggleWatch}
      tab={tab}
      isFiltered={isFiltered}
      onClearFilters={onClearFilters}
      filters={<p>filters-slot</p>}
      activityLabel={(activity) => activity.name}
      onApplicationAction={onApplicationAction}
      now={NOW}
    />,
  )

describe("MyEventsOverview", () => {
  it("shows every application with its state and links to the event", async () => {
    await renderOverview(
      list([
        {
          status: "PENDING",
          isEventCancelled: false,
          canRateOrganizer: false,
          event: event({ id: "e1", title: "Florbal" }),
        },
        {
          status: "APPROVED",
          isEventCancelled: false,
          canRateOrganizer: false,
          event: event({ id: "e2", title: "Deskovky" }),
        },
        {
          status: "REJECTED",
          isEventCancelled: false,
          canRateOrganizer: false,
          event: event({ id: "e3", title: "Squash" }),
        },
        {
          status: "WITHDRAWN",
          isEventCancelled: false,
          canRateOrganizer: false,
          event: event({ id: "e4", title: "Plavání" }),
        },
        {
          status: "EVENT_CANCELLED",
          isEventCancelled: true,
          canRateOrganizer: false,
          event: event({ id: "e5", title: "Šachy" }),
        },
      ]),
    )

    const applications = screen.getByRole("list")
    expect(within(applications).getAllByRole("link")).toHaveLength(5)
    for (const label of [
      "Čeká na schválení",
      "Schváleno",
      "Zamítnuto",
      "Odhlášeno",
      "Akce zrušena",
    ]) {
      expect(within(applications).getByText(label)).toBeInTheDocument()
    }
    expect(within(applications).getByRole("link", { name: /Deskovky/ })).toHaveAttribute(
      "href",
      "/events/e2",
    )
  })

  it("shows the totals in the tabs, not the number of loaded rows", async () => {
    await renderOverview(
      list(
        [{ status: "PENDING", isEventCancelled: false, canRateOrganizer: false, event: event() }],
        {
          total: 45,
          hasMore: true,
        },
      ),
      list([event({ id: "h1" })], { total: 12 }),
    )

    expect(screen.getByRole("link", { name: "Přihlášky (45)" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Pořádám (12)" })).toBeInTheDocument()
  })

  // The tab lives in the URL, so a link can open either one.
  it("links the tabs to their URL and marks the one on screen", async () => {
    await renderOverview(
      list([
        { status: "PENDING", isEventCancelled: false, canRateOrganizer: false, event: event() },
      ]),
      list([event()]),
    )

    const tabs = screen.getByRole("navigation", { name: "Moje akce" })
    const applications = within(tabs).getByRole("link", { name: /Přihlášky/ })
    const hosted = within(tabs).getByRole("link", { name: /Pořádám/ })
    expect(applications).toHaveAttribute("href", "/my-events")
    expect(applications).toHaveAttribute("aria-current", "page")
    expect(hosted).toHaveAttribute("href", "/my-events?tab=hosted")
    expect(hosted).not.toHaveAttribute("aria-current")
  })

  it("lists hosted events in their own tab without an application state", async () => {
    await renderOverview(
      list([
        {
          status: "APPROVED",
          isEventCancelled: false,
          canRateOrganizer: false,
          event: event({ id: "e1", title: "Cizí akce" }),
        },
      ]),
      list([event({ id: "h1", title: "Moje akce" })]),
      { tab: "hosted" },
    )

    expect(screen.getByRole("link", { name: /Pořádám/ })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: /Moje akce/ })).toHaveAttribute("href", "/events/h1")
    expect(screen.queryByRole("link", { name: /Cizí akce/ })).not.toBeInTheDocument()
    expect(screen.queryByText("Schváleno")).not.toBeInTheDocument()
  })

  // The organizer still has the event an administrator hid.
  it("marks a hosted event an administrator hid", async () => {
    await renderOverview(
      list([]),
      list([
        { ...event({ id: "h1", title: "Skrytá" }), isHidden: true },
        { ...event({ id: "h2", title: "Viditelná" }), isHidden: false },
      ]),
      { tab: "hosted" },
    )

    expect(screen.getByRole("link", { name: /Skrytá/ })).toHaveTextContent("Skrytá správcem")
    expect(screen.getByRole("link", { name: /Viditelná/ })).not.toHaveTextContent("Skrytá správcem")
  })

  // Paid promotion is labelled wherever the event is listed.
  it("puts a crown after the title of a promoted event, and says so", async () => {
    await renderOverview(
      list([]),
      list([
        event({ id: "h1", title: "Propagovaná", isPromoted: true }),
        event({ id: "h2", title: "Obyčejná" }),
      ]),
      { tab: "hosted" },
    )

    expect(
      screen.getByRole("link", { name: /^Dnes 19:00 Propagovaná Propagovaná akce / }),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Obyčejná/ })).not.toHaveTextContent("Propagovaná akce")
  })

  // The organizer sees which of their events only the invited get to.
  it("puts a lock after the title of a private event, and says so", async () => {
    await renderOverview(
      list([]),
      list([
        { ...event({ id: "h1", title: "Parta" }), visibility: "PRIVATE" as const },
        { ...event({ id: "h2", title: "Veřejná" }), visibility: "PUBLIC" as const },
      ]),
      { tab: "hosted" },
    )

    expect(
      screen.getByRole("link", { name: /^Dnes 19:00 Parta Soukromá akce / }),
    ).toBeInTheDocument()
    expect(screen.getByTitle("Soukromá akce")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Veřejná/ })).not.toHaveTextContent("Soukromá akce")
  })

  // The organizer is pointed to the participants they may still rate.
  it("marks a hosted event with participants to rate and leads to the rating from its menu", async () => {
    const user = userEvent.setup()
    await renderOverview(
      list([]),
      list([
        {
          ...event({ id: "h1", title: "Proběhlý florbal" }),
          isHidden: false,
          participantsToRate: 3,
        },
        {
          ...event({ id: "h2", title: "Ohodnocený florbal" }),
          isHidden: false,
          participantsToRate: 0,
        },
      ]),
      { tab: "hosted" },
    )

    expect(screen.getByRole("link", { name: /Proběhlý florbal/ })).toHaveTextContent("K hodnocení")
    expect(screen.getByRole("link", { name: /Ohodnocený florbal/ })).not.toHaveTextContent(
      "K hodnocení",
    )
    expect(screen.getAllByRole("button", { name: /Možnosti akce/ })).toHaveLength(1)

    await user.click(screen.getByRole("button", { name: /Proběhlý florbal/ }))

    expect(await screen.findByRole("menuitem", { name: "Ohodnotit účastníky" })).toHaveAttribute(
      "href",
      "/events/h1/ratings",
    )
  })

  it("says so in a tab that has nothing", async () => {
    await renderOverview(
      list([
        { status: "PENDING", isEventCancelled: false, canRateOrganizer: false, event: event() },
      ]),
      list([]),
      {
        tab: "hosted",
      },
    )

    expect(screen.getByText("Zatím nepořádáte žádnou akci.")).toBeInTheDocument()
  })

  it("shows the filters with the tabs", async () => {
    await renderOverview(
      list([
        { status: "PENDING", isEventCancelled: false, canRateOrganizer: false, event: event() },
      ]),
    )

    expect(screen.getByText("filters-slot")).toBeInTheDocument()
  })

  it("says nothing matches a filter and offers to clear it", async () => {
    const onClearFilters = vi.fn()
    await renderOverview(list([]), list([]), { isFiltered: true, onClearFilters })

    // Not "nothing yet": the tabs and the filters stay, so the filter can change.
    expect(screen.queryByText("Zatím tu nic není")).not.toBeInTheDocument()
    expect(screen.getByText("filters-slot")).toBeInTheDocument()
    expect(screen.getByText("Nic nenalezeno")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Vymazat filtry" }))
    expect(onClearFilters).toHaveBeenCalledOnce()
  })

  it("marks the rows of the previous filter while the new ones load", async () => {
    await renderOverview(
      list(
        [{ status: "PENDING", isEventCancelled: false, canRateOrganizer: false, event: event() }],
        { isStale: true },
      ),
    )

    expect(screen.getByRole("list").parentElement?.parentElement).toHaveAttribute(
      "aria-busy",
      "true",
    )
  })

  it("offers to find an event when there is nothing at all", async () => {
    await renderOverview()

    expect(screen.getByText("Zatím tu nic není")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Najít akci" })).toHaveAttribute("href", "/events")
  })

  it("loads the next page on request and keeps the rows loaded", async () => {
    const onLoadMore = vi.fn()
    await renderOverview(
      list(
        [
          {
            status: "PENDING",
            isEventCancelled: false,
            canRateOrganizer: false,
            event: event({ title: "Florbal" }),
          },
        ],
        {
          total: 30,
          hasMore: true,
          onLoadMore,
        },
      ),
    )

    await userEvent.click(screen.getByRole("button", { name: "Načíst další" }))

    expect(onLoadMore).toHaveBeenCalledOnce()
    expect(screen.getByRole("link", { name: /Florbal/ })).toBeInTheDocument()
  })

  it("hides the button on the last page", async () => {
    await renderOverview(
      list(
        [{ status: "PENDING", isEventCancelled: false, canRateOrganizer: false, event: event() }],
        { hasMore: false },
      ),
    )

    expect(screen.queryByRole("button", { name: "Načíst další" })).not.toBeInTheDocument()
  })

  it("keeps the rows when a later page or a reload fails, and retries that", async () => {
    const onRetry = vi.fn()
    await renderOverview(
      list(
        [
          {
            status: "PENDING",
            isEventCancelled: false,
            canRateOrganizer: false,
            event: event({ title: "Florbal" }),
          },
        ],
        {
          error: new Error("boom"),
          hasMore: true,
          onRetry,
        },
      ),
    )

    expect(screen.getByRole("link", { name: /Florbal/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /znovu|Zkusit/i }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  // The way out of an application, right from the overview.
  describe("the row's menu", () => {
    const started = event({
      startAt: new Date(2026, 9, 22, 7, 0),
      endAt: new Date(2026, 9, 22, 9, 0),
    })

    it("offers to withdraw a waiting request and to cancel a seat", async () => {
      const onApplicationAction = vi.fn()
      const waiting = {
        status: "PENDING",
        isEventCancelled: false,
        canRateOrganizer: false,
        event: event({ id: "e1", title: "Florbal" }),
      } as const
      const seated = {
        status: "APPROVED",
        isEventCancelled: false,
        canRateOrganizer: false,
        event: event({ id: "e2", title: "Deskovky" }),
      } as const
      await renderOverview(list([waiting, seated]), list([]), { onApplicationAction })

      await userEvent.click(screen.getByRole("button", { name: "Možnosti přihlášky: Florbal" }))
      await userEvent.click(await screen.findByRole("menuitem", { name: "Zrušit žádost" }))
      expect(onApplicationAction).toHaveBeenLastCalledWith("withdraw", waiting)

      await userEvent.click(screen.getByRole("button", { name: "Možnosti přihlášky: Deskovky" }))
      await userEvent.click(await screen.findByRole("menuitem", { name: "Zrušit účast" }))
      expect(onApplicationAction).toHaveBeenLastCalledWith("cancel", seated)

      // The row itself still leads to the detail.
      expect(screen.getByRole("link", { name: /Deskovky/ })).toHaveAttribute("href", "/events/e2")
    })

    // The server says when the organizer may still be rated. The row
    // says so with a badge and the menu leads to the rating.
    it("offers the rating of the organizer once the event is over", async () => {
      await renderOverview(
        list([
          {
            status: "APPROVED",
            isEventCancelled: false,
            canRateOrganizer: true,
            event: { ...started, id: "e1", title: "Turnaj" },
          },
          {
            status: "APPROVED",
            isEventCancelled: false,
            canRateOrganizer: false,
            event: { ...started, id: "e2", title: "Deskovky" },
          },
        ]),
        list([]),
        { onApplicationAction: vi.fn() },
      )

      expect(screen.getAllByText("K hodnocení")).toHaveLength(1)
      expect(screen.getByRole("link", { name: /Turnaj/ })).toHaveTextContent("K hodnocení")
      // Rated or past the period: no badge and nothing in the menu's place.
      expect(
        screen.queryByRole("button", { name: "Možnosti přihlášky: Deskovky" }),
      ).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole("button", { name: "Možnosti přihlášky: Turnaj" }))
      const rate = await screen.findByRole("menuitem", { name: "Ohodnotit organizátora" })
      expect(rate).toHaveAttribute("href", "/events/e1/ratings")
      // Too late to leave the event: the rating is the only thing offered.
      expect(screen.getAllByRole("menuitem")).toHaveLength(1)
    })

    it.each([
      [
        "a rejected request",
        { status: "REJECTED", isEventCancelled: false, canRateOrganizer: false, event: event() },
      ],
      [
        "a seat given back",
        { status: "WITHDRAWN", isEventCancelled: false, canRateOrganizer: false, event: event() },
      ],
      [
        "a cancelled event",
        {
          status: "EVENT_CANCELLED",
          isEventCancelled: true,
          canRateOrganizer: false,
          event: event(),
        },
      ],
      [
        "a seat on an event that started",
        { status: "APPROVED", isEventCancelled: false, canRateOrganizer: false, event: started },
      ],
      [
        "a request on an event that started",
        { status: "PENDING", isEventCancelled: false, canRateOrganizer: false, event: started },
      ],
    ] as const)("has nothing for %s", async (_, application) => {
      await renderOverview(list([application]), list([]), { onApplicationAction: vi.fn() })

      expect(screen.queryByRole("button", { name: /Možnosti přihlášky/ })).not.toBeInTheDocument()
    })

    it("goes away once the event starts on a page left open", async () => {
      // Only the clock and the minute tick are fake, so the router still loads.
      vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] })
      try {
        const startAt = new Date(2026, 9, 22, 19, 0)
        vi.setSystemTime(new Date(startAt.getTime() - 30_000))
        await renderWithRouter(
          <MyEventsOverview
            applications={list([
              {
                status: "APPROVED",
                isEventCancelled: false,
                canRateOrganizer: false,
                event: event({ startAt }),
              },
            ])}
            hosted={list([])}
            interested={list([])}
            tab="applications"
            activityLabel={(activity) => activity.name}
            onApplicationAction={vi.fn()}
          />,
        )
        expect(screen.getByRole("button", { name: /Možnosti přihlášky/ })).toBeInTheDocument()

        act(() => {
          vi.advanceTimersByTime(60_000)
        })

        expect(screen.queryByRole("button", { name: /Možnosti přihlášky/ })).not.toBeInTheDocument()
      } finally {
        vi.useRealTimers()
      }
    })

    it("is not there when the page offers no action", async () => {
      await renderOverview(
        list([
          { status: "APPROVED", isEventCancelled: false, canRateOrganizer: false, event: event() },
        ]),
      )

      expect(screen.queryByRole("button", { name: /Možnosti přihlášky/ })).not.toBeInTheDocument()
    })
  })

  it("counts free seats on other people's events and the minimum on one's own", async () => {
    const application = {
      isEventCancelled: false,
      canRateOrganizer: false,
      event: event(),
    } as const
    const { unmount } = await renderOverview(
      list([{ ...application, status: "APPROVED" }]),
      list([]),
    )
    expect(screen.getByText("Poslední 3 místa")).toBeInTheDocument()
    unmount()

    await renderOverview(
      list([]),
      list([
        event({ id: "h1", takenCount: 4 }),
        event({ id: "h2", takenCount: 8 }),
        event({ id: "h3", takenCount: 10 }),
      ]),
      { tab: "hosted" },
    )
    expect(screen.getByText("do minima chybí 4")).toBeInTheDocument()
    expect(screen.getByText("minimum splněno")).toBeInTheDocument()
    expect(screen.getByText("Plno")).toBeInTheDocument()
  })

  it("says nothing about the seats of an event that is over or called off", async () => {
    const past = { startAt: new Date(2026, 9, 15, 19, 0), endAt: new Date(2026, 9, 15, 21, 0) }
    await renderOverview(
      list([
        {
          status: "APPROVED",
          isEventCancelled: false,
          canRateOrganizer: false,
          event: event({ id: "a1", ...past }),
        },
        {
          status: "EVENT_CANCELLED",
          isEventCancelled: true,
          canRateOrganizer: false,
          event: event({ id: "a2" }),
        },
      ]),
    )

    expect(screen.getByText("Schváleno")).toBeInTheDocument()
    expect(screen.getByText("Akce zrušena")).toBeInTheDocument()
    expect(screen.getAllByRole("img", { name: "Obsazeno 7 z 10" })).toHaveLength(2)
    expect(screen.queryByText(/míst|chybí|minimum|Probíhá/)).not.toBeInTheDocument()
  })

  // Their badge speaks of them, so only the missing words say the event is not on.
  it.each(["WITHDRAWN", "REJECTED"] as const)(
    "offers no seats of a cancelled event to someone whose application is %s",
    async (status) => {
      const application = { status, canRateOrganizer: false }
      await renderOverview(
        list([
          { ...application, isEventCancelled: true, event: event({ id: "a1" }) },
          { ...application, isEventCancelled: false, event: event({ id: "a2" }) },
        ]),
      )

      // Only the event that is still on says how many seats it has left.
      expect(screen.getAllByText("Poslední 3 místa")).toHaveLength(1)
      expect(screen.getAllByRole("img", { name: "Obsazeno 7 z 10" })).toHaveLength(1)
    },
  )

  it("shows the error of a list that failed on its first load and reloads it", async () => {
    const onReload = vi.fn()
    await renderOverview(
      list([], { error: new Error("boom"), onReload }),
      list([event()], { total: 1 }),
    )

    await userEvent.click(screen.getByRole("button", { name: /znovu|Zkusit/i }))
    expect(onReload).toHaveBeenCalledOnce()
  })

  describe("the Zajímá mě tab", () => {
    const saved = (overrides: Partial<InterestedEvent> = {}): InterestedEvent => ({
      ...event(),
      state: "UPCOMING",
      watchesFreeSpot: false,
      canWatchFreeSpot: false,
      applicationStatus: null,
      ...overrides,
    })

    it("shows the count in the tab and the saved events with whether they can be joined", async () => {
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list(
          [
            saved({ id: "i1", title: "Volejbal", takenCount: 7, maxParticipants: 10 }),
            saved({ id: "i2", title: "Badminton", takenCount: 4, maxParticipants: 4 }),
          ],
          { total: 23, hasMore: true },
        ),
      })

      expect(screen.getByRole("link", { name: "Zajímá mě (23)" })).toHaveAttribute(
        "aria-current",
        "page",
      )
      const rows = screen.getByRole("list")
      expect(within(rows).getByRole("link", { name: /Volejbal/ })).toHaveAttribute(
        "href",
        "/events/i1",
      )
      // Once: the words by the seats, no badge that repeats them or counts to the minimum.
      expect(within(rows).getByText("Poslední 3 místa")).toBeInTheDocument()
      expect(within(rows).queryByText(/chybí|volná místa/)).not.toBeInTheDocument()
      // Not green: to someone who would like to go, a full event is no success.
      expect(within(rows).getByText("Plno")).toHaveClass("text-muted-foreground")
      expect(screen.getByRole("button", { name: "Načíst další" })).toBeInTheDocument()
    })

    // The list keeps an event the person applied to, so the row says they did.
    it.each<[InterestedEvent["applicationStatus"], string]>([
      ["APPROVED", "Schváleno"],
      ["PENDING", "Čeká na schválení"],
      ["REJECTED", "Zamítnuto"],
    ])("shows the own application %s beside the seats", async (applicationStatus, label) => {
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([
          saved({
            id: "i2",
            title: "Badminton",
            takenCount: 4,
            maxParticipants: 4,
            applicationStatus,
          }),
        ]),
      })

      expect(screen.getByText(label)).toBeInTheDocument()
      expect(screen.getByText("Plno")).toBeInTheDocument()
    })

    it("says once that a saved event runs, and offers none of its seats", async () => {
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([saved({ id: "i2", startAt: new Date(2026, 9, 22, 7, 0) })]),
      })

      expect(screen.getByText("Probíhá")).toBeInTheDocument()
      expect(screen.queryByText(/míst/)).not.toBeInTheDocument()
    })

    it.each<[string, Partial<InterestedEvent>, string]>([
      ["signed off, who may ask again", { applicationStatus: "WITHDRAWN" }, "Plno"],
      ["of an event that is over", { applicationStatus: "APPROVED", state: "PAST" }, "Proběhla"],
      [
        "of an event called off",
        { applicationStatus: "EVENT_CANCELLED", state: "CANCELLED" },
        "Zrušena",
      ],
    ])("keeps the state of the event for someone %s", async (_, overrides, label) => {
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([
          saved({ id: "i2", title: "Badminton", takenCount: 4, maxParticipants: 4, ...overrides }),
        ]),
      })

      expect(screen.getByText(label)).toBeInTheDocument()
      expect(screen.queryByText("Schváleno")).not.toBeInTheDocument()
      expect(screen.queryByText("Odhlášeno")).not.toBeInTheDocument()
    })

    it("puts what is over or cancelled apart, under its own heading", async () => {
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([
          saved({ id: "i1", title: "Volejbal" }),
          saved({ id: "i2", title: "Tenis", state: "CANCELLED" }),
          saved({ id: "i3", title: "Squash", state: "PAST" }),
        ]),
      })

      const past = screen.getByRole("region", { name: "Proběhlé a zrušené" })
      expect(within(past).getByRole("link", { name: /Tenis/ })).toBeInTheDocument()
      expect(within(past).getByText("Zrušena")).toBeInTheDocument()
      expect(within(past).getByText("Proběhla")).toBeInTheDocument()
      // Their seats stay drawn, without a word about who could still come.
      expect(within(past).getAllByRole("img", { name: "Obsazeno 7 z 10" })).toHaveLength(2)
      expect(within(past).queryByText(/míst|chybí|minimum/)).not.toBeInTheDocument()
      expect(within(past).queryByRole("link", { name: /Volejbal/ })).not.toBeInTheDocument()
    })

    it("takes an event off the list from the row's menu", async () => {
      const onRemoveInterest = vi.fn()
      const user = userEvent.setup()
      const tenis = saved({ id: "i2", title: "Tenis", state: "PAST" })
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([tenis]),
        onRemoveInterest,
      })

      await user.click(screen.getByRole("button", { name: "Možnosti uložené akce: Tenis" }))
      await user.click(screen.getByRole("menuitem", { name: "Odebrat ze seznamu" }))

      expect(onRemoveInterest).toHaveBeenCalledWith(tenis)
    })

    it("marks a watched event and lets its row stop the watching", async () => {
      const onToggleWatch = vi.fn()
      const user = userEvent.setup()
      const badminton = saved({
        id: "i2",
        title: "Badminton",
        takenCount: 10,
        watchesFreeSpot: true,
      })
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([badminton]),
        onRemoveInterest: vi.fn(),
        onToggleWatch,
      })

      expect(screen.getByText("Plno")).toBeInTheDocument()
      expect(screen.getByText("Hlídám místo")).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Možnosti uložené akce: Badminton" }))
      await user.click(screen.getByRole("menuitem", { name: "Přestat hlídat volné místo" }))

      expect(onToggleWatch).toHaveBeenCalledWith(badminton, false)
    })

    it("lets the row of a full event start the watching when the server allows it", async () => {
      const onToggleWatch = vi.fn()
      const user = userEvent.setup()
      const badminton = saved({
        id: "i2",
        title: "Badminton",
        takenCount: 10,
        canWatchFreeSpot: true,
      })
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([badminton]),
        onRemoveInterest: vi.fn(),
        onToggleWatch,
      })

      expect(screen.queryByText("Hlídám místo")).not.toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Možnosti uložené akce: Badminton" }))
      await user.click(screen.getByRole("menuitem", { name: "Hlídat volné místo" }))

      expect(onToggleWatch).toHaveBeenCalledWith(badminton, true)
    })

    it.each<[string, Partial<InterestedEvent>]>([
      ["with a free seat", { canWatchFreeSpot: false }],
      ["over, even if still watched", { state: "PAST", watchesFreeSpot: true }],
      ["under way", { startAt: new Date(2026, 9, 22, 7, 0), watchesFreeSpot: true }],
    ])("offers no watching for an event %s", async (_, overrides) => {
      const user = userEvent.setup()
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([saved({ id: "i2", title: "Badminton", ...overrides })]),
        onRemoveInterest: vi.fn(),
        onToggleWatch: vi.fn(),
      })

      expect(screen.queryByText("Hlídám místo")).not.toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Možnosti uložené akce: Badminton" }))
      expect(screen.queryByRole("menuitem", { name: /hlídat/i })).not.toBeInTheDocument()
      expect(screen.getByRole("menuitem", { name: "Odebrat ze seznamu" })).toBeInTheDocument()
    })

    it("explains the list while nothing is saved, even when the other tabs are empty too", async () => {
      await renderOverview(list([]), list([]), { tab: "interested" })

      expect(
        screen.getByRole("heading", { name: "Zatím nemáte nic uloženého" }),
      ).toBeInTheDocument()
      expect(screen.getByRole("link", { name: "Procházet akce" })).toHaveAttribute(
        "href",
        "/events",
      )
      // The tabs stay, so the person can go back to the other lists.
      expect(screen.getByRole("link", { name: "Zajímá mě (0)" })).toBeInTheDocument()
    })

    it("says nothing matches when only the filter empties it", async () => {
      const onClearFilters = vi.fn()
      await renderOverview(list([]), list([]), {
        tab: "interested",
        interested: list([], { total: 0 }),
        isFiltered: true,
        onClearFilters,
      })

      expect(screen.queryByText("Zatím nemáte nic uloženého")).not.toBeInTheDocument()
      expect(screen.getByText("Nic nenalezeno")).toBeInTheDocument()
      await userEvent.click(screen.getByRole("button", { name: "Vymazat filtry" }))
      expect(onClearFilters).toHaveBeenCalled()
    })
  })
})
