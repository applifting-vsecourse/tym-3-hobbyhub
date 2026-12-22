import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { CardSeats } from "@/components/hobbyhub/cards/CardFoot/CardSeats"
import { ClockTime } from "@/components/hobbyhub/cards/ClockTime"
import { OrganizerCard } from "@/components/hobbyhub/cards/OrganizerCard"
import { TicketCard } from "@/components/hobbyhub/cards/TicketCard"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"

const seats = { taken: 3, min: 4, max: 6 }

describe("FreeSeatsLabel", () => {
  it("speaks of free seats, never of the minimum", () => {
    const { rerender } = render(
      <FreeSeatsLabel
        taken={3}
        max={6}
      />,
    )
    expect(screen.getByText("3 volná místa")).toBeInTheDocument()

    rerender(
      <FreeSeatsLabel
        taken={5}
        max={6}
      />,
    )
    expect(screen.getByText("Chybíš už jenom ty")).toBeInTheDocument()

    rerender(
      <FreeSeatsLabel
        taken={2}
        max={6}
      />,
    )
    expect(screen.getByText("Volno")).toHaveClass("text-success-ink")
  })
})

describe("CardSeats", () => {
  it("draws a small roster seat by seat", () => {
    render(
      <CardSeats
        taken={1}
        min={2}
        max={3}
      />,
    )
    const roster = screen.getByRole("img")
    expect(roster.querySelectorAll("[data-slot=activity-avatar]")).toHaveLength(1)
    expect(roster.querySelectorAll("[data-slot=open-seat][data-state=missing]")).toHaveLength(1)
    expect(roster.querySelectorAll("[data-slot=open-seat][data-state=free]")).toHaveLength(1)
  })

  it("sums up a big roster: who goes, then at most three open seats", () => {
    render(
      <CardSeats
        taken={9}
        min={12}
        max={20}
      />,
    )
    const roster = screen.getByRole("img")
    expect(roster).toHaveAccessibleName("Obsazeno 9 z 20, chybí 3")
    expect(roster).toHaveTextContent("9")
    expect(roster.querySelectorAll("[data-slot=open-seat]")).toHaveLength(3)
  })
})

describe("TicketCard", () => {
  it("shows the day and time on the stub and the free seats", () => {
    render(
      <TicketCard
        {...seats}
        title="Florbal pro každého"
        day="Dnes"
        time="19:00"
        place="Hala Letná, Praha 7"
        activity="florbal"
      />,
    )
    expect(screen.getByRole("heading", { name: "Florbal pro každého" })).toBeInTheDocument()
    expect(screen.getByText("19:00")).toBeInTheDocument()
    expect(screen.getByText("3 volná místa")).toBeInTheDocument()
  })

  it("stamps the stub with the viewer's seat or request, and keeps the free seats", () => {
    const props = { ...seats, title: "Florbal", day: "Dnes", time: "19:00", place: "Hala Letná" }
    const { rerender } = render(
      <TicketCard
        {...props}
        viewerState="JOINED"
      />,
    )
    expect(screen.getByText("✓ Jdeš").parentElement).toHaveClass("bg-success-soft")
    expect(screen.getByText("3 volná místa")).toBeInTheDocument()

    rerender(
      <TicketCard
        {...props}
        viewerState="PENDING"
      />,
    )
    expect(screen.getByText("Čeká na schválení").parentElement).toHaveClass("bg-pending-soft")
  })
})

describe("ClockTime", () => {
  it("keeps the clock big and puts AM or PM small under it", () => {
    const { rerender } = render(
      <ClockTime
        time="5:00 PM"
        className="typo-clock"
      />,
    )
    expect(screen.getByText("5:00")).toHaveClass("typo-clock")
    expect(screen.getByText("PM")).toHaveClass("typo-caption")

    rerender(
      <ClockTime
        time="17:00"
        className="typo-clock"
      />,
    )
    expect(screen.getByText("17:00")).toHaveClass("typo-clock")
  })
})

describe("OrganizerCard", () => {
  const props = {
    ...seats,
    title: "Okruh kolem Slap",
    when: "so 28. 11. · 9:00",
    organizerName: "pedal_petra",
  }

  it("shows who runs the event, when, and the free seats", () => {
    render(<OrganizerCard {...props} />)
    expect(screen.getByRole("heading", { name: "Okruh kolem Slap" })).toBeInTheDocument()
    expect(screen.getByText("pedal_petra")).toBeInTheDocument()
    expect(screen.getByText("so 28. 11. · 9:00")).toBeInTheDocument()
    expect(screen.getByText("3 volná místa")).toBeInTheDocument()
  })

  it("puts the viewer's own state in place of the free seats", () => {
    render(
      <OrganizerCard
        {...props}
        viewerState="JOINED"
      />,
    )
    expect(screen.queryByText("3 volná místa")).not.toBeInTheDocument()
  })
})
