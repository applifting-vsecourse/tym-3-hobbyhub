import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { FreeSpotWatchPanel } from "./FreeSpotWatchPanel"

const BASKETBALL = { id: "e2", title: "Páteční basketbal", startAt: new Date(2030, 0, 4, 18, 30) }

const renderPanel = async ({
  isOn = false,
  isWatchingPaid = false,
  watchedElsewhere = null as (typeof BASKETBALL)[] | null,
} = {}) => {
  const watching = {
    setWatching: vi.fn(),
    watchInsteadOf: vi.fn(),
    dismissLimit: vi.fn(),
    watchedElsewhere,
  }
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FreeSpotWatchPanel
        eventId="e1"
        offer={{ kind: "toggle", isOn }}
        signInFrom="/events/e1"
        watching={watching}
        isWatchingPaid={isWatchingPaid}
      />
    </QueryClientProvider>,
  )
  return watching
}

describe("FreeSpotWatchPanel", () => {
  it("replies in a window when the person watches another event", async () => {
    const { watchInsteadOf } = await renderPanel({ watchedElsewhere: [BASKETBALL] })

    await userEvent.click(screen.getByRole("button", { name: "Hlídat radši tuhle" }))

    expect(watchInsteadOf).toHaveBeenCalledWith("e2")
  })

  it("starts watching by itself once it is paid for", async () => {
    const { setWatching } = await renderPanel({ isWatchingPaid: true })

    expect(setWatching).toHaveBeenCalledExactlyOnceWith(true)
  })

  it.each([
    ["nothing was paid", { isWatchingPaid: false }],
    ["the event is watched already", { isWatchingPaid: true, isOn: true }],
  ])("starts nothing when %s", async (_case, options) => {
    const { setWatching } = await renderPanel(options)

    expect(setWatching).not.toHaveBeenCalled()
  })
})
