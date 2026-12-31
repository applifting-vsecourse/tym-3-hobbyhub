import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { RepeatedEventGate } from "./RepeatedEventGate"

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const subscription = (isPremium: boolean) => ({
  isPremium,
  status: isPremium ? "ACTIVE" : "NONE",
  currentPeriodStart: isPremium ? "2030-01-15T12:00:00.000Z" : null,
  currentPeriodEnd: isPremium ? "2030-02-15T12:00:00.000Z" : null,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [],
})

const PAST = {
  id: "e1",
  title: "Čtvrteční florbal",
  description: "Hrajeme pro radost.",
  equipment: null,
  imageUrl: null,
  status: "FINISHED",
  visibility: "PUBLIC",
  venueType: "ONLINE",
  isAddressPublic: false,
  approvalMode: "MANUAL",
  allowsSubstitutes: true,
  maxSubstitutes: null,
  startAt: "2026-10-01T17:00:00.000Z",
  endAt: "2026-10-01T19:00:00.000Z",
  publishedAt: "2026-09-20T12:00:00.000Z",
  createdAt: "2026-09-20T12:00:00.000Z",
  minParticipants: 6,
  maxParticipants: 12,
  externalOccupiedSpots: 0,
  externalGroups: [],
  approvedCount: 8,
  occupiedSpots: 8,
  missingToMinimum: 0,
  freeSpots: 4,
  fillState: "MINIMUM_REACHED",
  contributionAmount: null,
  contributionNote: null,
  externalChatUrl: null,
  accessNote: null,
  contact: null,
  location: null,
  activity: { id: "a1", name: "Florbal", icon: "floorball" },
  organizerId: "u1",
  cancellationReason: null,
  cancellationNote: null,
}

/** Answers by the end of the path, in turn; the last answer stays. */
const server = (routes: Record<string, [number, unknown][]>) => {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const { pathname } = new URL(request.url)
      const answers = Object.entries(routes).find(([path]) => pathname.endsWith(path))?.[1]
      const answer = answers && answers.length > 1 ? answers.shift() : answers?.[0]
      return Promise.resolve(answer ? json(...answer) : json(404, {}))
    }),
  )
}

const renderGate = (eventId: string | undefined) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RepeatedEventGate eventId={eventId}>
        {(repeated) => <p>Formulář: {repeated?.title ?? "prázdný"}</p>}
      </RepeatedEventGate>
    </QueryClientProvider>,
  )

const ERROR = "Minulou akci se nepodařilo načíst. Zkuste to prosím znovu."

describe("RepeatedEventGate", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("offers another try when the subscription does not load, and then opens the form", async () => {
    const user = userEvent.setup()
    server({
      "/subscription": [
        [500, {}],
        [200, subscription(true)],
      ],
      "/events/e1/manage": [[200, PAST]],
    })
    await renderGate("e1")

    expect(await screen.findByText(ERROR)).toBeInTheDocument()
    expect(screen.queryByText(/^Formulář/)).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Načíst znovu" }))
    expect(await screen.findByText("Formulář: Čtvrteční florbal")).toBeInTheDocument()
    expect(screen.queryByText(ERROR)).not.toBeInTheDocument()
  })

  it("offers another try when the past event does not load", async () => {
    const user = userEvent.setup()
    server({
      "/subscription": [[200, subscription(true)]],
      "/events/e1/manage": [
        [500, {}],
        [200, PAST],
      ],
    })
    await renderGate("e1")

    expect(await screen.findByText(ERROR)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Načíst znovu" }))
    expect(await screen.findByText("Formulář: Čtvrteční florbal")).toBeInTheDocument()
  })

  it.each<[string, string | undefined, [number, unknown]]>([
    ["without premium", "e1", [200, subscription(false)]],
    ["for a plain new event, whatever happens to the subscription", undefined, [500, {}]],
  ])("opens an empty form %s", async (_, eventId, answer) => {
    server({ "/subscription": [answer] })
    await renderGate(eventId)

    expect(await screen.findByText("Formulář: prázdný")).toBeInTheDocument()
    expect(screen.queryByText(ERROR)).not.toBeInTheDocument()
  })
})
