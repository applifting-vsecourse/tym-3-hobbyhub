import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"
import { FreeSeatsPill } from "@/components/hobbyhub/seats/FreeSeatsPill"
import { MinimumLabel } from "@/components/hobbyhub/seats/MinimumLabel"

describe("FreeSeatsLabel", () => {
  it.each([
    [2, "8 volných míst", "text-foreground"],
    [6, "4 volná místa", "text-foreground"],
    [7, "Poslední 3 místa", "text-highlight"],
    [8, "Poslední 2 místa", "text-highlight"],
    [9, "Poslední místo", "text-highlight"],
    [10, "Plno", "text-muted-foreground"],
  ])("with %i of 10 taken says %s", (taken, text, tone) => {
    render(
      <FreeSeatsLabel
        taken={taken}
        max={10}
      />,
    )
    expect(screen.getByText(text)).toHaveClass(tone)
  })

  it("says a running event runs, however many seats it has left", () => {
    render(
      <FreeSeatsLabel
        taken={9}
        max={10}
        phase="running"
      />,
    )
    expect(screen.getByText("Probíhá")).toHaveClass("text-muted-foreground")
  })

  it("says nothing once the event is over, and its pill goes with it", () => {
    const { container } = render(
      <>
        <FreeSeatsLabel
          taken={7}
          max={10}
          phase="over"
        />
        <FreeSeatsPill
          taken={7}
          max={10}
          phase="over"
        />
      </>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe("MinimumLabel", () => {
  it.each([
    [2, "do minima chybí 4"],
    [6, "minimum splněno"],
    [10, "Plno"],
  ])("with %i of 10 taken and a minimum of 6 says %s", (taken, text) => {
    render(
      <MinimumLabel
        taken={taken}
        min={6}
        max={10}
      />,
    )
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it("looks for nobody once the event runs", () => {
    render(
      <MinimumLabel
        taken={2}
        min={6}
        max={10}
        phase="running"
      />,
    )
    expect(screen.getByText("Probíhá")).toBeInTheDocument()
  })
})
