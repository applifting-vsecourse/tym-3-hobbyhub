import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { DayBars } from "@/components/hobbyhub/charts/DayBars"

const bar = (day: number, value: number) => ({
  key: String(day),
  value,
  figure: String(value),
  label: `${day}.`,
  description: `${day}. prosince: ${value} zobrazení`,
})

describe("DayBars", () => {
  it("draws each bar by its share of the highest one", () => {
    render(
      <DayBars
        label="Zobrazení po dnech"
        bars={[bar(17, 5), bar(18, 20), bar(19, 0)]}
      />,
    )

    const items = within(screen.getByRole("list", { name: "Zobrazení po dnech" })).getAllByRole(
      "listitem",
    )
    const heights = items.map((item) => item.querySelector<HTMLElement>("[style]")?.style.height)
    expect(heights).toEqual(["25%", "100%", "0%"])
  })

  it("says every bar in words", () => {
    render(
      <DayBars
        label="Zobrazení po dnech"
        bars={[bar(17, 5)]}
      />,
    )

    expect(screen.getByText("17. prosince: 5 zobrazení")).toHaveClass("sr-only")
  })

  it("stays flat when nothing happened at all", () => {
    render(
      <DayBars
        label="Zobrazení po dnech"
        bars={[bar(17, 0)]}
      />,
    )

    expect(screen.getByRole("listitem").querySelector<HTMLElement>("[style]")?.style.height).toBe(
      "0%",
    )
  })
})
