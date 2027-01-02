import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { SavedEvent } from "@/features/event/api/myEventsSchemas"
import { aSaved, NOW } from "@/features/event/components/my-events/myEventsFixtures"
import { SavedEvents } from "@/features/event/components/my-events/SavedEvents"

const renderSaved = async (events: SavedEvent[]) => {
  const onRemove = vi.fn()
  const onToggleWatch = vi.fn()
  await renderWithRouter(
    <SavedEvents
      events={events}
      now={NOW}
      activityLabel={(activity) => activity.name}
      onRemove={onRemove}
      onToggleWatch={onToggleWatch}
    />,
  )
  return { onRemove, onToggleWatch }
}

const openMenu = () =>
  userEvent.click(screen.getByRole("button", { name: "Možnosti uložené akce: Čtvrteční florbal" }))

describe("SavedEvents", () => {
  it("says which events are watched and where a seat has opened up", async () => {
    await renderSaved([
      aSaved({ id: "a", title: "Uvolněná", watchesFreeSpot: true, hasFreedSpot: true }),
      aSaved({ id: "b", title: "Hlídaná", watchesFreeSpot: true, takenCount: 10 }),
      aSaved({ id: "c", title: "Jen uložená" }),
      aSaved({ id: "d", title: "Už běží", watchesFreeSpot: true, startAt: NOW }),
    ])

    const row = (title: string) => within(screen.getByRole("link", { name: new RegExp(title) }))
    expect(row("Uvolněná").getByText("Uvolnilo se místo")).toBeInTheDocument()
    expect(row("Uvolněná").queryByText("Hlídám místo")).not.toBeInTheDocument()
    expect(row("Hlídaná").getByText("Hlídám místo")).toBeInTheDocument()
    expect(row("Hlídaná").getByText("Plno")).toBeInTheDocument()
    // The seats say the rest: there is nothing to add about these two.
    expect(row("Jen uložená").queryByText(/místo$/)).not.toBeInTheDocument()
    expect(row("Už běží").queryByText("Hlídám místo")).not.toBeInTheDocument()
  })

  it("takes an event off the list", async () => {
    const event = aSaved()
    const { onRemove } = await renderSaved([event])

    await openMenu()
    expect(await screen.findAllByRole("menuitem")).toHaveLength(1)
    await userEvent.click(screen.getByRole("menuitem", { name: "Odebrat ze seznamu" }))

    expect(onRemove).toHaveBeenCalledWith(event)
  })

  it.each([
    [{ canWatchFreeSpot: true }, "Hlídat volné místo", true],
    [{ watchesFreeSpot: true }, "Přestat hlídat volné místo", false],
  ])("switches the watching: %j", async (overrides, label, shouldWatch) => {
    const event = aSaved(overrides)
    const { onToggleWatch } = await renderSaved([event])

    await openMenu()
    await userEvent.click(await screen.findByRole("menuitem", { name: label }))

    expect(onToggleWatch).toHaveBeenCalledWith(event, shouldWatch)
  })
})
