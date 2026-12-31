import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { PremiumIntro } from "@/features/premium/components/reminders/PremiumIntro"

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

/** Answers with the subscription; closing answers with what `close` says. */
const server = (
  subscription: object,
  close: () => Response = () => Response.json({ ...MEMBER, seenIntros: ["STATISTICS"] }),
) => {
  const sent: string[] = []
  const fetchMock = vi.fn(async (request: Request) => {
    if (request.method === "GET") return Response.json(subscription)
    sent.push(`${new URL(request.url).pathname} ${await request.clone().text()}`)
    return close()
  })
  vi.stubGlobal("fetch", fetchMock)
  return { sent, fetchMock }
}

const renderIntro = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PremiumIntro intro="STATISTICS" />
    </QueryClientProvider>,
  )

afterEach(() => vi.unstubAllGlobals())

describe("PremiumIntro", () => {
  it("introduces the feature to a member and goes for good once closed", async () => {
    const user = userEvent.setup()
    const { sent } = server(MEMBER)
    renderIntro()

    expect(
      await screen.findByRole("note", { name: "Tohle vám odemklo Premium" }),
    ).toHaveTextContent("Každý den vidíte, kolik lidí si vaši akci otevřelo.")
    await user.click(screen.getByRole("button", { name: "Rozumím" }))

    expect(screen.queryByRole("note")).not.toBeInTheDocument()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatch(/\/subscription\/intros\/seen {"intro":"STATISTICS"}$/)
    expect(screen.queryByRole("note")).not.toBeInTheDocument()
  })

  it.each([
    ["a member who has closed it", { ...MEMBER, seenIntros: ["STATISTICS"] }],
    ["someone without premium", { ...MEMBER, isPremium: false, status: "EXPIRED" }],
  ])("stays away from %s", async (_who, subscription) => {
    const { fetchMock } = server(subscription)
    renderIntro()

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    await Promise.resolve()
    expect(screen.queryByRole("note")).not.toBeInTheDocument()
  })

  it("comes back when the server did not take the closing", async () => {
    const user = userEvent.setup()
    server(MEMBER, () => Response.json({}, { status: 500 }))
    renderIntro()

    await user.click(await screen.findByRole("button", { name: "Rozumím" }))

    expect(await screen.findByRole("note")).toBeInTheDocument()
  })
})
