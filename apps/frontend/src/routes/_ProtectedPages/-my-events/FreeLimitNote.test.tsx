import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { FreeLimitNote } from "./FreeLimitNote"

const MEMBER = {
  isPremium: true,
  status: "ACTIVE",
  currentPeriodStart: "2030-01-15T12:00:00.000Z",
  currentPeriodEnd: "2030-02-15T12:00:00.000Z",
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [] as string[],
}

const server = (limits: { events: number; watching: number }, isPremium = true) => {
  const asked: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const { pathname } = new URL(request.url)
      asked.push(pathname)
      return Promise.resolve(
        Response.json(
          pathname.endsWith("/free-limits")
            ? {
                events: { count: limits.events, freeLimit: 3 },
                watching: { count: limits.watching, freeLimit: 1 },
              }
            : { ...MEMBER, isPremium },
        ),
      )
    }),
  )
  return asked
}

const renderNote = (of: "events" | "watching") =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FreeLimitNote
        userId="u1"
        of={of}
      />
    </QueryClientProvider>,
  )

afterEach(() => vi.unstubAllGlobals())

describe("FreeLimitNote", () => {
  it.each([
    [4, "Máte 4 vypsané akce. Bez Premium byste jich mohli mít jen 3."],
    [5, "Máte 5 vypsaných akcí. Bez Premium byste jich mohli mít jen 3."],
  ])("reminds a member with %i events on of the limit", async (events, text) => {
    server({ events, watching: 0 })
    renderNote("events")

    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  it("reminds a member who watches more events than one", async () => {
    server({ events: 0, watching: 2 })
    renderNote("watching")

    expect(
      await screen.findByText("Díky Premium hlídáte 2 akce najednou. Bez něj by to byla jedna."),
    ).toBeInTheDocument()
  })

  it("says nothing to a member who fits under the limit", async () => {
    const asked = server({ events: 3, watching: 1 })
    const { container } = renderNote("events")

    await waitFor(() => expect(asked.some((path) => path.endsWith("/free-limits"))).toBe(true))
    await Promise.resolve()
    expect(container).toBeEmptyDOMElement()
  })

  // Over the limit with events from the time they had premium.
  it("does not even ask for someone without premium", async () => {
    const asked = server({ events: 5, watching: 2 }, false)
    const { container } = renderNote("events")

    await waitFor(() => expect(asked).toHaveLength(1))
    await Promise.resolve()
    expect(asked.some((path) => path.endsWith("/free-limits"))).toBe(false)
    expect(container).toBeEmptyDOMElement()
  })
})
