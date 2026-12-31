import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent, { type UserEvent as User } from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { saveFile } from "@/lib/saveFile"
import { renderWithRouter } from "@/test/renderWithRouter"

import type { PaymentFilter } from "@/features/premium/api/premiumSchemas"
import { PaymentHistory } from "@/features/premium/components/payments/PaymentHistory"

vi.mock("@/lib/saveFile", () => ({ saveFile: vi.fn() }))

beforeEach(() => {
  vi.mocked(saveFile).mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const PAID = {
  id: "p1",
  number: "HH-2026-0000P1",
  type: "INITIAL",
  status: "SUCCEEDED",
  amount: 9900,
  currency: "CZK",
  periodStart: "2026-12-30T12:00:00.000Z",
  periodEnd: "2027-01-30T12:00:00.000Z",
  decidedAt: "2026-12-30T12:00:00.000Z",
  cardLast4: "4242",
  event: null,
}
const ONE_OFF = {
  ...PAID,
  amount: 2900,
  periodStart: null,
  periodEnd: null,
  event: { id: "e1", title: "Nedělní volejbal", startAt: "2027-01-03T12:00:00.000Z" },
}
const FAILED = {
  ...PAID,
  id: "p2",
  number: "HH-2026-0000P2",
  type: "RENEWAL",
  status: "FAILED",
  periodStart: null,
  periodEnd: null,
  decidedAt: "2026-11-30T12:00:00.000Z",
  cardLast4: "0341",
}
const REFUNDED = {
  ...ONE_OFF,
  id: "p3",
  type: "EVENT_TOPPING",
  status: "REFUNDED",
  decidedAt: "2026-11-14T12:00:00.000Z",
}

const page = (items: unknown[], total = items.length) => ({ items, total, years: [2027, 2026] })

type Answers = {
  payments: (search: URLSearchParams) => Response
  subscription?: Record<string, unknown>
  receipt?: () => Response
}

const server = ({ payments, subscription, receipt }: Answers) => {
  const asked: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const { pathname, searchParams } = new URL(request.url)
      if (pathname.endsWith("/receipt")) return Promise.resolve(receipt?.() ?? json(404, {}))
      if (pathname.endsWith("/payments")) {
        asked.push(searchParams.toString())
        return Promise.resolve(payments(searchParams))
      }
      return Promise.resolve(
        json(200, {
          isPremium: false,
          status: "EXPIRED",
          currentPeriodStart: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
          cardLast4: null,
          price: { amount: 9900, currency: "CZK" },
          teaserHiddenUntil: null,
          seenIntros: [],
          ...subscription,
        }),
      )
    }),
  )
  return asked
}

function Harness({ initial }: { initial: PaymentFilter }) {
  const [filter, setFilter] = useState(initial)
  return (
    <PaymentHistory
      filter={filter}
      onFilterChange={setFilter}
    />
  )
}

const renderHistory = (initial: PaymentFilter = {}) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Harness initial={initial} />
    </QueryClientProvider>,
  )

const open = async (name: RegExp) => {
  const user = userEvent.setup()
  await user.click(await screen.findByRole("button", { name }))
  return { user, sheet: within(await screen.findByRole("dialog")) }
}

describe("PaymentHistory", () => {
  it("groups the payments by month and marks only what went wrong or came back", async () => {
    server({ payments: () => json(200, page([PAID, FAILED, REFUNDED])) })
    await renderHistory()

    const december = await screen.findByRole("region", { name: "Prosinec 2026" })
    const november = screen.getByRole("region", { name: "Listopad 2026" })
    expect(within(december).getByRole("button")).toHaveTextContent("Předplatné na měsíc")
    expect(screen.queryByText("Zaplaceno")).not.toBeInTheDocument()
    expect(within(november).getByText("Zamítnuto")).toBeInTheDocument()
    expect(within(november).getByText("Vráceno")).toBeInTheDocument()
  })

  it("asks the server for the kind and the year from the address", async () => {
    const asked = server({ payments: () => json(200, page([PAID])) })
    await renderHistory({ kind: "topping", year: 2026 })

    await screen.findByRole("region", { name: "Prosinec 2026" })
    expect(asked).toEqual(["kind=TOPPING&year=2026&offset=0"])
    expect(screen.getByRole("link", { name: "Topování" })).toHaveAttribute("aria-current", "page")
    // The year stays when the kind changes.
    expect(screen.getByRole("link", { name: "Propagace" })).toHaveAttribute(
      "href",
      "/profile/settings/payments?kind=promotion&year=2026",
    )
    expect(screen.getByRole("combobox", { name: "Rok" })).toHaveTextContent("2026")
  })

  it("loads the next page after what it has", async () => {
    const asked = server({
      payments: (search) => json(200, page([search.get("offset") === "0" ? PAID : FAILED], 2)),
    })
    await renderHistory()

    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Načíst další" }))

    expect(await screen.findByRole("region", { name: "Listopad 2026" })).toBeInTheDocument()
    expect(asked).toEqual(["offset=0", "offset=1"])
    expect(screen.queryByRole("button", { name: "Načíst další" })).not.toBeInTheDocument()
  })

  it("keeps the loaded payments when the next page fails, and lets the user try again", async () => {
    let isDown = true
    server({
      payments: (search) =>
        search.get("offset") === "0"
          ? json(200, page([PAID], 2))
          : isDown
            ? json(500, {})
            : json(200, page([FAILED], 2)),
    })
    await renderHistory()

    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Načíst další" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Další platby se nepodařilo načíst.")
    expect(screen.getByRole("region", { name: "Prosinec 2026" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Topování" })).toBeInTheDocument()

    isDown = false
    await user.click(screen.getByRole("button", { name: "Načíst další" }))

    expect(await screen.findByRole("region", { name: "Listopad 2026" })).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("shows the way out of a filter nothing matches", async () => {
    server({
      payments: (search) => json(200, page(search.has("kind") ? [] : [PAID])),
    })
    await renderHistory({ kind: "promotion" })

    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Zobrazit všechny platby" }))

    expect(await screen.findByRole("region", { name: "Prosinec 2026" })).toBeInTheDocument()
  })

  it("offers no filter to someone who never paid", async () => {
    server({ payments: () => json(200, { items: [], total: 0, years: [] }) })
    await renderHistory()

    expect(await screen.findByText(/Zatím jste nic nezaplatili/)).toBeInTheDocument()
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument()
  })

  it("offers to try again when the payments fail to load", async () => {
    server({ payments: () => json(500, {}) })
    await renderHistory()

    expect(await screen.findByText("Platby se nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
  })

  it("shows the detail of a paid payment and downloads its confirmation", async () => {
    server({
      payments: () => json(200, page([PAID])),
      receipt: () => new Response("%PDF-", { status: 200 }),
    })
    await renderHistory()

    const { user, sheet } = await open(/Předplatné na měsíc/)
    expect(sheet.getByText("Zaplaceno")).toBeInTheDocument()
    expect(sheet.getByText("30. 12. 2026 – 30. 1. 2027")).toBeInTheDocument()
    expect(sheet.getByText("•••• 4242")).toBeInTheDocument()
    expect(sheet.getByText("HH-2026-0000P1")).toBeInTheDocument()
    await user.click(sheet.getByRole("button", { name: "Stáhnout potvrzení" }))

    await waitFor(() =>
      expect(saveFile).toHaveBeenCalledWith(
        expect.anything(),
        "hobbyhub-potvrzeni-HH-2026-0000P1.pdf",
      ),
    )
  })

  it("says so when the confirmation cannot be downloaded", async () => {
    server({ payments: () => json(200, page([PAID])), receipt: () => json(500, {}) })
    await renderHistory()

    const { user, sheet } = await open(/Předplatné na měsíc/)
    await user.click(sheet.getByRole("button", { name: "Stáhnout potvrzení" }))

    expect(await sheet.findByRole("alert")).toHaveTextContent("Potvrzení se nepodařilo stáhnout.")
    expect(saveFile).not.toHaveBeenCalled()
  })

  it.each([
    ["the button", (user: User) => user.click(screen.getByRole("button", { name: "Zavřít" }))],
    ["Escape", (user: User) => user.keyboard("{Escape}")],
  ])(
    "tells nothing of a failed download to the next payment, closed by %s",
    async (_way, close) => {
      // Both under the same month, so both open the same sheet.
      const refused = { ...FAILED, decidedAt: "2026-12-29T12:00:00.000Z" }
      server({ payments: () => json(200, page([PAID, refused])), receipt: () => json(500, {}) })
      await renderHistory()

      const { user, sheet } = await open(/Předplatné na měsíc/)
      await user.click(sheet.getByRole("button", { name: "Stáhnout potvrzení" }))
      await sheet.findByRole("alert")
      await close(user)
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      // The focus is back on the row, not lost on the page.
      expect(screen.getByRole("button", { name: /Předplatné na měsíc/ })).toHaveFocus()

      const next = await open(/Obnovení předplatného/)
      expect(next.sheet.getByText("Banka platbu zamítla, nic se nestrhlo.")).toBeInTheDocument()
      expect(next.sheet.queryByText(/Potvrzení se nepodařilo stáhnout/)).not.toBeInTheDocument()
    },
  )

  it("explains a refused payment and offers to subscribe again, with nothing to confirm", async () => {
    server({ payments: () => json(200, page([FAILED])) })
    await renderHistory()

    const { sheet } = await open(/Obnovení předplatného/)
    expect(sheet.getByText("Banka platbu zamítla, nic se nestrhlo.")).toBeInTheDocument()
    expect(
      await sheet.findByRole("button", { name: /Předplatit znovu za 99\sKč měsíčně/ }),
    ).toBeInTheDocument()
    expect(sheet.queryByRole("button", { name: "Stáhnout potvrzení" })).not.toBeInTheDocument()
  })

  it("asks for nothing once the person has paid since", async () => {
    server({
      payments: () => json(200, page([FAILED])),
      subscription: { isPremium: true, status: "ACTIVE" },
    })
    await renderHistory()

    const { sheet } = await open(/Obnovení předplatného/)
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect(sheet.queryByRole("button", { name: /Předplatit/ })).not.toBeInTheDocument()
  })

  it("says where the money of a returned payment goes", async () => {
    server({ payments: () => json(200, page([REFUNDED])) })
    await renderHistory()

    const { sheet } = await open(/Topování akce Nedělní volejbal/)
    expect(sheet.getByText("Peníze vracíme na kartu, ze které přišly.")).toBeInTheDocument()
    expect(sheet.queryByText("Platí do")).not.toBeInTheDocument()
    expect(sheet.queryByRole("button", { name: "Stáhnout potvrzení" })).not.toBeInTheDocument()
  })
})
