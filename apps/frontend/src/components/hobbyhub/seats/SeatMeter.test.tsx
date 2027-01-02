import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { SeatMeter } from "@/components/hobbyhub/seats/SeatMeter"

const columnsOf = (max: number, size: "md" | "sm") => {
  render(
    <SeatMeter
      size={size}
      taken={3}
      min={4}
      max={max}
    />,
  )
  return screen.getByRole("img").style.gridTemplateColumns
}

describe("SeatMeter", () => {
  it.each([
    [10, 10],
    [12, 6],
    [20, 10],
    // Longer lines would push the columns of a list out of place.
    [45, 10],
  ])("breaks %i seats in a row of a list after %i", (max, columns) => {
    expect(columnsOf(max, "sm")).toBe(`repeat(${columns}, max-content)`)
  })

  it("sums up what three lines do not hold, and still counts everyone", () => {
    render(
      <SeatMeter
        size="sm"
        taken={100}
        min={10}
        max={500}
      />,
    )

    const meter = screen.getByRole("img", { name: "Obsazeno 100 z 500, 400 volných míst" })
    expect(meter.querySelectorAll('[data-slot="seat"]')).toHaveLength(27)
    expect(meter).toHaveTextContent("+473")
  })

  it("keeps two even rows where it stands alone", () => {
    expect(columnsOf(30, "md")).toBe("repeat(15, max-content)")
  })
})
