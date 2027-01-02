import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import { SuggestedEventRow } from "@/features/event/components/SuggestedEventRow"

const NOW = new Date("2027-01-02T10:00:00Z")

const event = (takenCount: number, minParticipants: number, maxParticipants: number) =>
  ({
    id: "e1",
    title: "Fotbal",
    imageUrl: null,
    startAt: new Date("2027-01-03T17:00:00Z"),
    endAt: new Date("2027-01-03T19:00:00Z"),
    venueType: "PLACE",
    placeName: "Hala Letná",
    district: "Praha 7",
    city: "Praha",
    distanceKm: 2,
    activity: { id: "a1", name: "Fotbal", icon: "fotbal" },
    takenCount,
    minParticipants,
    maxParticipants,
    isPromoted: false,
    isTopped: false,
  }) as EventListItem

describe("SuggestedEventRow", () => {
  // The table of DESIGN.md: the words go by the free seats alone, the minimum
  // only decides which of the empty seats are dashed.
  it.each([
    { taken: 5, min: 10, max: 10, words: "5 volných míst", isLast: false, missing: 5, free: 0 },
    { taken: 6, min: 5, max: 10, words: "4 volná místa", isLast: false, missing: 0, free: 4 },
    { taken: 7, min: 8, max: 10, words: "Poslední 3 místa", isLast: true, missing: 1, free: 2 },
    { taken: 8, min: 8, max: 10, words: "Poslední 2 místa", isLast: true, missing: 0, free: 2 },
    { taken: 3, min: 4, max: 4, words: "Poslední místo", isLast: true, missing: 1, free: 0 },
    { taken: 9, min: 6, max: 10, words: "Poslední místo", isLast: true, missing: 0, free: 1 },
  ])(
    "says $words with $taken of $max going and $min needed",
    async ({ taken, min, max, words, isLast, missing, free }) => {
      await renderWithRouter(
        <SuggestedEventRow
          event={event(taken, min, max)}
          activityLabel={(activity) => activity.name}
          now={NOW}
        />,
      )

      const label = screen.getByText(words)
      expect(label).toHaveClass(isLast ? "text-highlight" : "text-foreground")
      const seats = [...screen.getByRole("link").querySelectorAll('[data-slot="seat"]')]
      expect(seats.map((seat) => seat.getAttribute("data-state"))).toEqual([
        ...Array<string>(taken).fill("taken"),
        ...Array<string>(missing).fill("missing"),
        ...Array<string>(free).fill("free"),
      ])
      expect(screen.queryByText(/minim|chybí/i)).not.toBeInTheDocument()
    },
  )

  it("keeps the action outside the link that covers the row", async () => {
    await renderWithRouter(
      <SuggestedEventRow
        event={event(5, 5, 10)}
        activityLabel={(activity) => activity.name}
        now={NOW}
        action={<button type="button">akce</button>}
      />,
    )

    expect(screen.getByRole("link")).not.toContainElement(
      screen.getByRole("button", { name: "akce" }),
    )
  })
})
