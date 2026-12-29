import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { MissingPlayersTeaser } from "@/features/premium/components/teasers/MissingPlayersTeaser"
import { PremiumInvitation } from "@/features/premium/components/teasers/PremiumInvitation"

const FREE = {
  isPremium: false,
  status: "NONE",
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null as string | null,
}

const NOW = new Date(2026, 11, 29, 12, 0)
const IN_A_WEEK = new Date(2027, 0, 5, 12, 0).toISOString()

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } })

/** The subscription, and what closing an offer answers; returns what was asked. */
const server = (subscription: Partial<typeof FREE> = {}) => {
  const requests: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname
      requests.push(`${request.method} ${path.replace(/^.*\/subscription/, "/subscription")}`)
      return Promise.resolve(
        json(
          path.endsWith("/teaser/dismiss")
            ? { ...FREE, teaserHiddenUntil: IN_A_WEEK }
            : { ...FREE, ...subscription },
        ),
      )
    }),
  )
  return requests
}

const renderUi = (ui: React.ReactNode) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>,
  )

afterEach(() => vi.unstubAllGlobals())

describe("PremiumInvitation", () => {
  const title = "Hrajte častěji, shánějte míň"

  it("invites someone signed in without premium, with the price", async () => {
    server()
    await renderUi(
      <PremiumInvitation
        isSignedIn
        now={NOW}
      />,
    )

    expect(await screen.findByRole("region", { name: title })).toBeInTheDocument()
    expect(screen.getByText(/^99\sKč měsíčně$/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Prohlédnout Premium" })).toHaveAttribute(
      "href",
      "/premium",
    )
    // The page has its own h1.
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument()
  })

  it("goes away when it is closed, for every device", async () => {
    const requests = server()
    await renderUi(
      <PremiumInvitation
        isSignedIn
        now={NOW}
      />,
    )

    await userEvent.click(await screen.findByRole("button", { name: "Skrýt na týden" }))

    await waitFor(() => expect(screen.queryByText(title)).not.toBeInTheDocument())
    expect(requests).toContain("POST /subscription/teaser/dismiss")
  })

  it.each([
    ["a member", { isPremium: true }],
    ["someone who closed an offer this week", { teaserHiddenUntil: IN_A_WEEK }],
  ])("leaves %s alone", async (_name, subscription) => {
    const requests = server(subscription)
    await renderUi(
      <PremiumInvitation
        isSignedIn
        now={NOW}
      />,
    )

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(screen.queryByText(title)).not.toBeInTheDocument()
  })

  it("asks nothing for a visitor", async () => {
    const requests = server()
    await renderUi(
      <PremiumInvitation
        isSignedIn={false}
        now={NOW}
      />,
    )

    expect(screen.queryByText(title)).not.toBeInTheDocument()
    expect(requests).toEqual([])
  })
})

describe("MissingPlayersTeaser", () => {
  it.each([
    [new Date(2027, 0, 1, 9, 0), 3, "Do začátku zbývají 3 dny a chybí 3 hráči"],
    [new Date(2026, 11, 30, 9, 0), 1, "Akce začíná zítra a chybí 1 hráč"],
    [new Date(2026, 11, 29, 20, 0), 5, "Akce začíná dnes a chybí 5 hráčů"],
  ])("says when the event starts and how many it is missing", async (startAt, missing, text) => {
    server()
    await renderUi(
      <MissingPlayersTeaser
        missing={missing}
        startAt={startAt}
        now={NOW}
      />,
    )
    expect(screen.getByRole("note")).toHaveTextContent(text)
  })

  it("opens the offer of promoting the event, and can be closed", async () => {
    const requests = server()
    await renderUi(
      <MissingPlayersTeaser
        missing={3}
        startAt={new Date(2027, 0, 1, 9, 0)}
        now={NOW}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Skrýt na týden" }))
    await waitFor(() => expect(requests).toContain("POST /subscription/teaser/dismiss"))

    await userEvent.click(screen.getByRole("button", { name: /Propagovat akci/ }))
    expect(await screen.findByText("až 50")).toBeInTheDocument()
  })
})
