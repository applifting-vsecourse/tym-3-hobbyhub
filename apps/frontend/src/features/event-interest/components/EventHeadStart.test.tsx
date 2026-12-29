import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { EventHeadStart } from "@/features/event-interest/components/EventHeadStart"

const NOW = new Date(2030, 0, 15, 18, 30)
const after = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => vi.useRealTimers())

const renderBand = (until: Date) =>
  render(
    <EventHeadStart
      until={until}
      joinAction={<button type="button">Požádat o účast</button>}
    />,
  )

describe("EventHeadStart", () => {
  it("says how long the head start lasts, with the way to the seat", () => {
    renderBand(after(11.5))

    expect(
      screen.getByRole("region", { name: "Uvolnilo se místo a máte náskok" }),
    ).toHaveTextContent("12 min než dáme vědět ostatním")
    expect(screen.getByRole("button", { name: "Požádat o účast" })).toBeInTheDocument()
  })

  it("counts down and goes once the others know", () => {
    renderBand(after(2))

    act(() => void vi.advanceTimersByTime(61_000))
    expect(screen.getByRole("region")).toHaveTextContent("1 min")

    act(() => void vi.advanceTimersByTime(60_000))
    expect(screen.queryByRole("region")).not.toBeInTheDocument()
  })
})
