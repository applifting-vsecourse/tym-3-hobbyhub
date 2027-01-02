import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { UpcomingEvent } from "@/features/event/api/myEventsSchemas"
import { anUpcoming, NOW } from "@/features/event/components/my-events/myEventsFixtures"
import { UpcomingEvents } from "@/features/event/components/my-events/UpcomingEvents"
import type { PagedList } from "@/features/event/lib/pagedList"

const renderList = async (
  items: UpcomingEvent[],
  overrides: Partial<PagedList<UpcomingEvent>> = {},
) => {
  const onAction = vi.fn()
  await renderWithRouter(
    <UpcomingEvents
      list={{
        items,
        total: items.length,
        isLoading: false,
        isStale: false,
        error: null,
        hasMore: false,
        isLoadingMore: false,
        onLoadMore: vi.fn(),
        onReload: vi.fn(),
        onRetry: vi.fn(),
        ...overrides,
      }}
      now={NOW}
      activityLabel={(activity) => activity.name}
      onAction={onAction}
    />,
  )
  return { onAction }
}

describe("UpcomingEvents", () => {
  it("says which side the person is on and counts the seats for that side", async () => {
    await renderList([
      anUpcoming({ id: "a", title: "Jdu tam" }),
      anUpcoming({ id: "b", title: "Moje" }, { status: "HOST", isPrivate: true, isHidden: true }),
      anUpcoming({ id: "c", title: "Čekám" }, { status: "PENDING" }),
      anUpcoming({ id: "d", title: "Plná", takenCount: 10 }, { status: "SUBSTITUTE" }),
    ])

    const row = (title: string) => within(screen.getByRole("link", { name: new RegExp(title) }))
    expect(row("Jdu tam").getByText("Jdu")).toBeInTheDocument()
    expect(row("Jdu tam").getByText("Poslední 3 místa")).toBeInTheDocument()
    expect(row("Jdu tam").getByText(/Pořádá Jana Nováková/)).toBeInTheDocument()
    expect(row("Moje").getByText("Pořádám")).toBeInTheDocument()
    expect(row("Moje").getByText("do minima chybí 1")).toBeInTheDocument()
    expect(row("Moje").getByText("Skrytá správcem")).toBeInTheDocument()
    expect(row("Moje").getByText("Soukromá akce")).toBeInTheDocument()
    expect(row("Čekám").getByText("Čeká na schválení")).toBeInTheDocument()
    expect(row("Plná").getByText("Náhradník")).toBeInTheDocument()
  })

  it.each([
    ["APPROVED", "Zrušit účast", "cancel"],
    ["PENDING", "Zrušit žádost", "withdraw"],
  ] as const)("offers %s the way out in its menu", async (status, label, action) => {
    const item = anUpcoming({}, { status })
    const { onAction } = await renderList([item])

    await userEvent.click(
      screen.getByRole("button", { name: "Možnosti přihlášky: Čtvrteční florbal" }),
    )
    await userEvent.click(await screen.findByRole("menuitem", { name: label }))

    expect(onAction).toHaveBeenCalledWith(action, item)
  })

  it("has no menu where there is no way out", async () => {
    await renderList([anUpcoming({}, { status: "HOST" }), anUpcoming({ id: "b", startAt: NOW })])

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  // The saved events under them stay in reach.
  it("folds the rest on a phone and unfolds it", async () => {
    await renderList(["a", "b", "c", "d", "e"].map((id) => anUpcoming({ id, title: id })))

    await userEvent.click(screen.getByRole("button", { name: "Zobrazit 2 další" }))

    expect(screen.queryByRole("button", { name: /^Zobrazit/ })).not.toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(5)
  })

  it("loads the next page", async () => {
    const onLoadMore = vi.fn()
    await renderList([anUpcoming()], { hasMore: true, onLoadMore })

    await userEvent.click(screen.getByRole("button", { name: "Načíst další" }))

    expect(onLoadMore).toHaveBeenCalled()
  })
})
