import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { PromoteEventAction } from "@/features/promotion/components/PromoteEventAction"

// #298, ADR-0034: "Topovat" on the detail of the main organizer's event.

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const RENEWS_AT = "2030-02-10T00:00:00.000Z"
const allowance = (used: number) => ({ limit: 3, used, remaining: 3 - used, renewsAt: RENEWS_AT })

type Routes = Record<string, () => Response>

// Answers by "METHOD path"; records what was sent.
const server = (routes: Routes) => {
  const sent: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname.replace(/^.*?\/(promotions|events)/, "$1")
      sent.push(`${request.method} ${path}`)
      const answer = routes[`${request.method} ${path}`]
      return Promise.resolve(answer ? answer() : json(404, {}))
    }),
  )
  return sent
}

const renderAction = (props: Partial<Parameters<typeof PromoteEventAction>[0]> = {}) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PromoteEventAction
        eventId="e1"
        isPromoted={false}
        userId="u1"
        {...props}
      />
    </QueryClientProvider>,
  )

describe("PromoteEventAction", () => {
  it("asks first, says what is left, then tops the event", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET promotions": () => json(200, { allowance: allowance(1), events: [] }),
      "POST events/e1/promotion": () => json(201, allowance(2)),
    })
    await renderAction()

    await user.click(screen.getByRole("button", { name: "Topovat" }))
    const sheet = await screen.findByRole("dialog", { name: "Topovat akci?" })
    expect(await within(sheet).findByText(/Zbývají vám 2 ze 3 topování/)).toBeInTheDocument()

    await user.click(within(sheet).getByRole("button", { name: "Topovat" }))

    await waitFor(() => expect(sent).toContain("POST events/e1/promotion"))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("leads to Premium without it", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET promotions": () => json(200, { allowance: null, events: [] }),
    })
    await renderAction()

    await user.click(screen.getByRole("button", { name: "Topovat" }))
    const sheet = await screen.findByRole("dialog", { name: "Topování je součástí Premium" })

    expect(await within(sheet).findByRole("link", { name: "Zobrazit Premium" })).toHaveAttribute(
      "href",
      "/premium",
    )
    expect(within(sheet).queryByRole("button", { name: "Topovat" })).not.toBeInTheDocument()
    expect(sent).not.toContain("POST events/e1/promotion")
  })

  it("is off once the month is spent, and says when the next comes", async () => {
    server({ "GET promotions": () => json(200, { allowance: allowance(3), events: [] }) })
    await renderAction()

    expect(
      await screen.findByText(/Všechna topování tohoto měsíce jsou využitá/),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Topovat" })).toBeDisabled()
  })

  it("says why the server refused", async () => {
    const user = userEvent.setup()
    server({
      "GET promotions": () => json(200, { allowance: allowance(0), events: [] }),
      "POST events/e1/promotion": () =>
        json(400, { statusCode: 400, message: ["x"], violations: ["EVENT_NOT_PROMOTABLE"] }),
    })
    await renderAction()

    await user.click(screen.getByRole("button", { name: "Topovat" }))
    const sheet = await screen.findByRole("dialog", { name: "Topovat akci?" })
    await within(sheet).findByText(/Zbývají vám 3 ze 3/)
    await user.click(within(sheet).getByRole("button", { name: "Topovat" }))

    expect(
      await within(sheet).findByText("Topovat jde jen veřejnou akci, která ještě nezačala."),
    ).toBeInTheDocument()
  })

  it("only says so for an event topped already", async () => {
    server({ "GET promotions": () => json(200, { allowance: allowance(1), events: [] }) })
    await renderAction({ isPromoted: true })

    expect(screen.getByText("Topováno do začátku akce")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Topovat" })).not.toBeInTheDocument()
  })

  it("offers itself right after the event was created", async () => {
    server({ "GET promotions": () => json(200, { allowance: allowance(0), events: [] }) })
    const onOfferShown = vi.fn()
    await renderAction({ isOffered: true, onOfferShown })

    expect(await screen.findByRole("dialog", { name: "Topovat akci?" })).toBeInTheDocument()
    expect(onOfferShown).toHaveBeenCalled()
  })
})
