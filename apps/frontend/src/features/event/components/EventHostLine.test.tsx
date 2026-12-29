import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { EventHostLine } from "@/features/event/components/EventHostLine"

const event = {
  organizerName: "Jana Nováková",
  isOrganizerPremium: true,
  group: null,
  contributionAmount: 150,
}

describe("EventHostLine", () => {
  it("puts the medal right after the organizer's name", () => {
    const { container } = render(<EventHostLine event={event} />)

    expect(container).toHaveTextContent(/Jana Nováková HobbyHub Premium · 150/)
  })

  it("has no medal when a group speaks for its event", () => {
    const { container } = render(
      <EventHostLine event={{ ...event, group: { id: "g1", name: "Florbal Kobylisy" } }} />,
    )

    expect(container).toHaveTextContent("Florbal Kobylisy")
    expect(container).not.toHaveTextContent("HobbyHub Premium")
  })

  it("has none for a visitor, whom the server does not tell", () => {
    const { container } = render(
      <EventHostLine event={{ ...event, isOrganizerPremium: undefined }} />,
    )

    expect(container).not.toHaveTextContent("HobbyHub Premium")
  })
})
