import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { aSaved } from "@/features/event/components/my-events/myEventsFixtures"

import { SavedRemovalProvider } from "./SavedRemovalProvider"
import { useSavedEvents } from "./useSavedEvents"

const { removeEventInterest, toast } = vi.hoisted(() => ({
  removeEventInterest: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn(), dismiss: vi.fn() }),
}))
vi.mock("@/features/event-interest/api/eventInterest", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  removeEventInterest,
}))
vi.mock("sonner", () => ({ toast }))

function List({ name }: { name: string }) {
  const { list, onRemove } = useSavedEvents("u1")
  return (
    <section aria-label={name}>
      <p>{list.total} celkem</p>
      {list.items.map((event) => (
        <button
          key={event.id}
          onClick={() => onRemove(event)}
        >
          Odebrat {event.title}
        </button>
      ))}
    </section>
  )
}

/** The overview and the whole list, one at a time under what they share. */
function Pages() {
  const [isWhole, setIsWhole] = useState(false)
  return (
    <SavedRemovalProvider>
      <button onClick={() => setIsWhole(true)}>Zobrazit všechny</button>
      {isWhole ? (
        <List
          key="whole"
          name="Uložené"
        />
      ) : (
        <List
          key="overview"
          name="Přehled"
        />
      )}
    </SavedRemovalProvider>
  )
}

afterEach(() => vi.unstubAllGlobals())

describe("useSavedEvents", () => {
  it("still offers a removed event back after going to the whole list", async () => {
    const items = [aSaved({ id: "e1", title: "Florbal" }), aSaved({ id: "e2", title: "Šachy" })]
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ items, total: 2, nextOffset: null }))),
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Pages />
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByRole("button", { name: "Odebrat Florbal" }))
    await userEvent.click(screen.getByRole("button", { name: "Zobrazit všechny" }))

    expect(screen.getByRole("region", { name: "Uložené" })).toHaveTextContent("1 celkem")
    expect(screen.queryByRole("button", { name: "Odebrat Florbal" })).not.toBeInTheDocument()
    expect(removeEventInterest).not.toHaveBeenCalled()

    const [, options] = toast.mock.calls.at(-1) as [string, { action: { onClick: () => void } }]
    act(() => options.action.onClick())

    expect(screen.getByRole("button", { name: "Odebrat Florbal" })).toBeInTheDocument()
    expect(removeEventInterest).not.toHaveBeenCalled()
  })
})
