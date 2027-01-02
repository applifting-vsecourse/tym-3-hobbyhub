import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { UpcomingEvent } from "@/features/event/api/myEventsSchemas"
import { anUpcoming, NOW } from "@/features/event/components/my-events/myEventsFixtures"
import { NextEvent } from "@/features/event/components/my-events/NextEvent"

const renderNext = async (upcoming: UpcomingEvent, now = NOW) => {
  const onCancel = vi.fn()
  const onInvite = vi.fn()
  await renderWithRouter(
    <NextEvent
      upcoming={upcoming}
      now={now}
      onCancel={onCancel}
      onInvite={onInvite}
    />,
  )
  return { onCancel, onInvite }
}

const actions = () =>
  [...screen.queryAllByRole("link"), ...screen.queryAllByRole("button")].map(
    (element) => element.textContent,
  )

describe("NextEvent", () => {
  it("says when, where and how many go, and leads to the event", async () => {
    await renderNext(anUpcoming({ takenCount: 8 }))

    expect(screen.getByRole("region", { name: "Čtvrteční florbal" })).toBeInTheDocument()
    expect(screen.getByText("Začíná za 11 hodin")).toBeInTheDocument()
    expect(screen.getByText("Dnes 19:00")).toBeInTheDocument()
    expect(screen.getByText("ZŠ Kobylisy, Praha 8 · do 21:00")).toBeInTheDocument()
    expect(screen.getByText("Jde vás 8, zbývají poslední 2 místa")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Zobrazit akci" })).toHaveAttribute(
      "href",
      "/events/e1",
    )
  })

  it.each([{ isPromoted: true }, { isTopped: true }])(
    "marks paid promotion after the title: %j",
    async (promotion) => {
      await renderNext(anUpcoming(promotion))

      expect(
        screen.getByRole("heading", { name: "Čtvrteční florbal Propagovaná akce" }),
      ).toBeInTheDocument()
    },
  )

  it("marks a private event of its host after the title", async () => {
    await renderNext(anUpcoming({}, { status: "HOST", isPrivate: true }))

    expect(
      screen.getByRole("heading", { name: "Čtvrteční florbal Soukromá akce" }),
    ).toBeInTheDocument()
  })

  it("lets the person say they cannot come, until the event starts", async () => {
    const upcoming = anUpcoming()
    const { onCancel } = await renderNext(upcoming)

    await userEvent.click(screen.getByRole("button", { name: "Nemůžu přijít" }))

    expect(onCancel).toHaveBeenCalledWith(upcoming.event)
  })

  it("says that a running event is on and offers no way out of it", async () => {
    await renderNext(anUpcoming(), new Date(2026, 9, 22, 19, 30))

    expect(screen.getByText("Právě probíhá")).toBeInTheDocument()
    expect(screen.getByText("Do 21:00")).toBeInTheDocument()
    expect(screen.getByText("Jde vás 7")).toBeInTheDocument()
    expect(actions()).toEqual(["Zobrazit akci"])
  })

  // Of a hidden address the list has only the area: nobody navigates there.
  it("navigates to a public address only", async () => {
    const position = { latitude: 50.1, longitude: 14.4 }
    await renderNext(anUpcoming(position))
    expect(screen.getByRole("link", { name: "Navigovat" })).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent("50.1,14.4")),
    )
  })

  it("does not navigate to a hidden address", async () => {
    await renderNext(anUpcoming({ latitude: 50.1, longitude: 14.4, isAddressPublic: false }))
    expect(screen.queryByRole("link", { name: "Navigovat" })).not.toBeInTheDocument()
  })

  describe("to its host", () => {
    const hosted = (overrides: Partial<UpcomingEvent> = {}) =>
      anUpcoming({}, { status: "HOST", ...overrides })

    it("puts the waiting requests first, before the missing people", async () => {
      await renderNext(hosted({ pendingRequestCount: 3, needsPeople: true }))

      expect(screen.getByText("Pořádám")).toBeInTheDocument()
      expect(screen.getByText("Obsazeno 7 z 10, do minima chybí 1")).toBeInTheDocument()
      expect(actions()).toEqual(["Vyřídit 3 žádosti", "Zobrazit akci"])
      expect(screen.getByRole("link", { name: "Vyřídit 3 žádosti" })).toHaveAttribute(
        "href",
        "/events/e1/participants?tab=requests",
      )
    })

    it("asks to invite people when some are missing", async () => {
      const upcoming = hosted({ needsPeople: true })
      const { onInvite } = await renderNext(upcoming)

      await userEvent.click(screen.getByRole("button", { name: "Pozvat lidi" }))

      expect(onInvite).toHaveBeenCalledWith(upcoming)
    })

    // A link to its page would open it to nobody; the detail has the invite link.
    it("leads to the detail to invite people to a private event", async () => {
      await renderNext(hosted({ needsPeople: true, isPrivate: true }))

      expect(screen.getByRole("link", { name: "Pozvat lidi" })).toHaveAttribute(
        "href",
        "/events/e1",
      )
    })

    it("offers just the event when it needs nothing", async () => {
      await renderNext(hosted())

      expect(actions()).toEqual(["Zobrazit akci"])
    })

    it("says that an administrator hid the event", async () => {
      await renderNext(hosted({ isHidden: true }))

      expect(screen.getByText("Skrytá správcem")).toBeInTheDocument()
    })
  })
})
