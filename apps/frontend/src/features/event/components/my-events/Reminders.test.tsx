import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { Reminder } from "@/features/event/api/myEventsSchemas"
import { aReminder, NOW } from "@/features/event/components/my-events/myEventsFixtures"
import { Reminders } from "@/features/event/components/my-events/Reminders"

const renderReminders = async (reminders: Reminder[], isFolded = false) => {
  const onInvite = vi.fn()
  await renderWithRouter(
    <Reminders
      reminders={reminders}
      now={NOW}
      isFolded={isFolded}
      onInvite={onInvite}
    />,
  )
  return { onInvite }
}

describe("Reminders", () => {
  it.each([
    [
      aReminder("JOIN_REQUESTS", { count: 3 }),
      "3 žádosti o účast",
      "Vyřídit",
      "/participants?tab=requests",
    ],
    [aReminder("FREED_SEAT"), "Uvolnilo se místo", "Zobrazit", ""],
    [aReminder("RATE_ORGANIZER"), "Ohodnoťte organizátora", "Ohodnotit", "/ratings"],
    [
      aReminder("RATE_PARTICIPANTS", { count: 5 }),
      "Ohodnoťte 5 účastníků",
      "Ohodnotit",
      "/ratings",
    ],
    // A link to a private event lets nobody in: its detail has the invite link.
    [aReminder("MISSING_PEOPLE", { isPrivate: true }), "Chybí 1 člověk do minima", "Pozvat", ""],
  ] as const)("leads to where it is dealt with: %j", async (reminder, text, action, path) => {
    await renderReminders([reminder])

    const item = screen.getByRole("listitem")
    expect(item).toHaveTextContent(text)
    expect(item).toHaveTextContent("Čtvrteční florbal · Dnes 19:00")
    expect(
      within(item).getByRole("link", { name: `${action}: Čtvrteční florbal` }),
    ).toHaveAttribute("href", `/events/e1${path}`)
  })

  it("opens the sharing of an event that misses people", async () => {
    const reminder = aReminder("MISSING_PEOPLE", { count: 2 })
    const { onInvite } = await renderReminders([reminder])

    expect(screen.getByText("Chybí 2 lidé do minima")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Pozvat: Čtvrteční florbal" }))

    expect(onInvite).toHaveBeenCalledWith(reminder)
  })

  it("is one line with the count on a phone, which unfolds", async () => {
    await renderReminders([aReminder("FREED_SEAT"), aReminder("RATE_ORGANIZER")], true)

    expect(screen.queryByRole("listitem")).not.toBeInTheDocument()
    const line = screen.getByRole("button", { name: "K vyřízení 2 věci" })
    expect(line).toHaveAttribute("aria-expanded", "false")
    await userEvent.click(line)

    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })

  it("is not there when nothing waits", async () => {
    await renderReminders([])

    expect(screen.queryByText("K vyřízení")).not.toBeInTheDocument()
  })
})
