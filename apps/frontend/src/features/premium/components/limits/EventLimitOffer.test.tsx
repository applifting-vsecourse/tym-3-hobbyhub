import type { ComponentProps } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { EventLimitOffer } from "@/features/premium/components/limits/EventLimitOffer"

const eventsOn = (...titles: string[]) =>
  titles.map((title, i) => ({ id: `e${i}`, title, startAt: new Date(2030, 0, i + 2, 9, 0) }))

const renderOffer = (props: Partial<ComponentProps<typeof EventLimitOffer>> = {}) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventLimitOffer
        isOpen
        onOpenChange={vi.fn()}
        limit={3}
        events={eventsOn("Plavání", "Tenis", "Výlet na kolech")}
        refused={{ title: "Nedělní basket", startAt: new Date(2030, 0, 13, 10, 0) }}
        getDraft={vi.fn()}
        onLeave={vi.fn()}
        {...props}
      />
    </QueryClientProvider>,
  )

describe("EventLimitOffer", () => {
  it("shows the three events the organizer has and the fourth that waits for premium", async () => {
    await renderOffer()

    expect(screen.getByRole("dialog", { name: "Máte vypsané 3 akce ze 3" })).toBeInTheDocument()
    expect(screen.getByText("Další vytvoříte s Premium.")).toBeInTheDocument()
    expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Plaváníst 2. 1. v 9:00",
      "Tenisčt 3. 1. v 9:00",
      "Výlet na kolechpá 4. 1. v 9:00",
      "Nedělní basketne 13. 1. v 10:00 · zveřejníte s Premium",
    ])
  })

  it("says that nothing is lost and lets the organizer go back to the form", async () => {
    const onOpenChange = vi.fn()
    await renderOffer({ onOpenChange })

    expect(screen.getByText(/Rozepsaná akce se neztratí/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Teď ne" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  // Left over from premium: "5 ze 3" would read as a mistake.
  it("says the real number to someone over the limit, and keeps the list short", async () => {
    await renderOffer({ events: eventsOn("A", "B", "C", "D", "E") })

    expect(screen.getByRole("dialog", { name: "Máte vypsaných 5 akcí" })).toBeInTheDocument()
    expect(
      screen.getByText("Vypsané akce vám zůstanou. Další vytvoříte s Premium."),
    ).toBeInTheDocument()
    expect(screen.getByText("a další 3 akce")).toBeInTheDocument()
    expect(screen.queryByText("C")).not.toBeInTheDocument()
  })
})
