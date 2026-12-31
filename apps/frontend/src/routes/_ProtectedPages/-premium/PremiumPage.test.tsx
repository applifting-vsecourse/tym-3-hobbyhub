import { StrictMode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { goTo } from "@/lib/redirect"
import { renderWithRouter } from "@/test/renderWithRouter"

import type { CancelFacts } from "@/features/premium/components/membership/PremiumSubscription/cancelFacts"

import { PremiumPage } from "./PremiumPage"

vi.mock("@/lib/redirect", () => ({ goTo: vi.fn() }))

beforeEach(() => {
  vi.mocked(goTo).mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const PRICE = { amount: 9900, currency: "CZK" }
const END = "2030-02-15T12:00:00.000Z"

const NONE = {
  isPremium: false,
  status: "NONE",
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: PRICE,
  teaserHiddenUntil: null,
  seenIntros: [],
}
const ACTIVE_BASE = {
  isPremium: true,
  status: "ACTIVE",
  currentPeriodStart: "2030-01-15T12:00:00.000Z",
  currentPeriodEnd: END,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: PRICE,
  teaserHiddenUntil: null,
  seenIntros: [],
}
const ACTIVE = { ...ACTIVE_BASE, cardLast4: "4242" }

const PAID = {
  id: "pay1",
  type: "INITIAL",
  status: "SUCCEEDED",
  amount: 9900,
  currency: "CZK",
  periodStart: "2030-01-15T12:00:00.000Z",
  periodEnd: END,
  createdAt: "2030-01-15T12:00:00.000Z",
  event: null,
}

type Routes = Record<string, () => Response>

// Answers by "METHOD path"; records what was sent.
const server = (routes: Routes) => {
  const sent: { method: string; path: string; body: string }[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname.replace(/^.*?\/subscription/, "subscription")
      sent.push({ method: request.method, path, body: await request.clone().text() })
      const answer = routes[`${request.method} ${path}`]
      return answer ? answer() : json(404, {})
    }),
  )
  return sent
}

const renderPage = (
  props: {
    checkoutResult?: string
    cancelFacts?: CancelFacts
    onCheckoutHandled?: (outcome: string | null) => void
    isStrict?: boolean
  } = {},
) => {
  const page = (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PremiumPage
        name="CaffeinatedDuck"
        usage={<p>Využití v měsíci</p>}
        cancelFacts={props.cancelFacts}
        checkoutResult={props.checkoutResult}
        onCheckoutHandled={props.onCheckoutHandled ?? (() => undefined)}
      />
    </QueryClientProvider>
  )
  return renderWithRouter(props.isStrict ? <StrictMode>{page}</StrictMode> : page)
}

describe("PremiumPage", () => {
  it("offers premium for 99 Kč a month and sends the user to the gateway", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET subscription": () => json(200, NONE),
      "GET subscription/payments": () => json(200, []),
      "POST subscription/checkout": () => json(201, { redirectUrl: "http://gateway.test/pay" }),
    })
    await renderPage()

    // The same card as for a member, then what premium unlocks.
    expect(await screen.findByText("Zatím bez premia")).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: "HobbyHub Premium" })).toBeInTheDocument()
    expect(screen.getByText("CaffeinatedDuck")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Když hledáte, kde si zahrát" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Když akce pořádáte" })).toBeInTheDocument()
    expect(screen.queryByText("Využití v měsíci")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /Předplatit za 99\sKč měsíčně/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
    expect(sent).toContainEqual(
      expect.objectContaining({ method: "POST", path: "subscription/checkout" }),
    )
    expect(
      screen.getByText("Zatím jste nic nezaplatili. Každá platba se objeví tady."),
    ).toBeInTheDocument()
  })

  it("shows an active subscription with its payments, and cancels it after asking", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => json(200, [PAID]),
      "POST subscription/cancel": () => json(200, { ...ACTIVE, cancelAtPeriodEnd: true }),
    })
    await renderPage()

    expect(await screen.findByText("Aktivní")).toBeInTheDocument()
    expect(screen.getByText("Platí do 15. února 2030")).toBeInTheDocument()
    expect(screen.getByText("Využití v měsíci")).toBeInTheDocument()
    expect(screen.queryByText("Co premium odemyká")).not.toBeInTheDocument()
    expect(await screen.findByText("Zaplaceno")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Zrušit předplatné" }))
    // The sheet's own button; the open sheet hides the one that opened it.
    const confirm = (await screen.findAllByRole("button", { name: "Zrušit předplatné" })).at(-1)
    if (!confirm) throw new Error("The sheet did not open")
    await user.click(confirm)

    await waitFor(() =>
      expect(sent).toContainEqual(
        expect.objectContaining({ method: "POST", path: "subscription/cancel" }),
      ),
    )
  })

  // ADR-0057
  it("says what ends and what stays before cancelling, and lets the member keep it", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => json(200, [PAID]),
    })
    await renderPage({
      cancelFacts: { goldCover: "Koruna", hasUnusedAllowance: true, hasRunningTopping: false },
    })
    await user.click(await screen.findByRole("button", { name: "Zrušit předplatné" }))

    const dialog = await screen.findByRole("dialog", { name: "Zrušit předplatné?" })
    const ends = within(dialog).getByRole("region", { name: "Co 15. února skončí" })
    expect(within(ends).getAllByRole("listitem")).toHaveLength(9)
    expect(
      within(ends).getByText("Zlatá obálka Koruna a odznak u fotky se schovají."),
    ).toBeInTheDocument()
    const stays = within(dialog).getByRole("region", { name: "Co vám zůstane" })
    expect(
      within(stays).getByText("Nevyužité propagace a topování můžete použít do 15. února."),
    ).toBeInTheDocument()
    expect(within(stays).queryByText(/Topování, které už běží/)).not.toBeInTheDocument()

    // Leaving is as easy to see as staying.
    const [cancel, keep] = ["Zrušit předplatné", "Nechat si Premium"].map((name) =>
      within(dialog).getByRole("button", { name }),
    )
    if (!cancel || !keep) throw new Error("two buttons expected")
    expect(cancel.className).toBe(keep.className)
    await user.click(keep)

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(sent.some(({ method }) => method === "POST")).toBe(false)
  })

  it("leaves out what is not known of the member", async () => {
    const user = userEvent.setup()
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => json(200, [PAID]),
    })
    await renderPage()
    await user.click(await screen.findByRole("button", { name: "Zrušit předplatné" }))

    const dialog = await screen.findByRole("dialog", { name: "Zrušit předplatné?" })
    expect(within(dialog).getByText("Zlatý odznak u vaší fotky se schová.")).toBeInTheDocument()
    expect(within(dialog).queryByText(/^Nevyužité propagace/)).not.toBeInTheDocument()
  })

  it("offers to take a cancellation back", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET subscription": () => json(200, { ...ACTIVE, cancelAtPeriodEnd: true }),
      "GET subscription/payments": () => json(200, [PAID]),
      "POST subscription/resume": () => json(200, ACTIVE),
    })
    await renderPage()

    expect(await screen.findByText("Zrušeno")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Obnovit předplatné" }))

    await waitFor(() =>
      expect(sent).toContainEqual(
        expect.objectContaining({ method: "POST", path: "subscription/resume" }),
      ),
    )
  })

  it("says premium runs out after a failed renewal, and offers to buy again", async () => {
    server({
      "GET subscription": () => json(200, { ...ACTIVE, status: "EXPIRED" }),
      "GET subscription/payments": () => json(200, []),
    })
    await renderPage()

    expect(await screen.findByText("Neobnoví se")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /Předplatit znovu za 99\sKč měsíčně/ }),
    ).toBeInTheDocument()
  })

  it("hands the gateway's result over once and reports the payment", async () => {
    const onCheckoutHandled = vi.fn()
    const sent = server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => json(200, [PAID]),
      "POST subscription/checkout/complete": () =>
        json(200, { outcome: "SUCCEEDED", purpose: "SUBSCRIPTION", subscription: ACTIVE }),
    })
    await renderPage({ checkoutResult: "signed.result", onCheckoutHandled })

    expect(await screen.findByText(/^Zaplaceno\. Premium máte do/)).toBeInTheDocument()
    await waitFor(() => expect(onCheckoutHandled).toHaveBeenCalledTimes(1))
    // The outcome goes along, for the way back to an offer.
    expect(onCheckoutHandled).toHaveBeenCalledWith("SUCCEEDED")
    const completes = sent.filter((request) => request.path === "subscription/checkout/complete")
    expect(completes).toEqual([
      expect.objectContaining({ body: JSON.stringify({ result: "signed.result" }) }),
    ])
  })

  // Paid in two tabs; the second payment is returned.
  it("says a payment for premium paid already is refunded", async () => {
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => json(200, [PAID]),
      "POST subscription/checkout/complete": () =>
        json(200, { outcome: "REFUNDED", purpose: "SUBSCRIPTION", subscription: ACTIVE }),
    })
    await renderPage({ checkoutResult: "signed.result" })

    expect(await screen.findByText(/^Premium už máte zaplacené z jiné platby/)).toBeInTheDocument()
  })

  it("reports a declined payment", async () => {
    server({
      "GET subscription": () => json(200, NONE),
      "GET subscription/payments": () => json(200, []),
      "POST subscription/checkout/complete": () =>
        json(200, { outcome: "FAILED", purpose: "SUBSCRIPTION", subscription: NONE }),
    })
    await renderPage({ checkoutResult: "signed.result" })

    expect(
      await screen.findByText(
        "Platba byla zamítnuta a nic se nestrhlo. Zkuste to prosím jinou kartou.",
      ),
    ).toBeInTheDocument()
  })

  it("offers to try again when the subscription fails to load", async () => {
    server({
      "GET subscription": () => json(500, {}),
      "GET subscription/payments": () => json(500, {}),
    })
    await renderPage()

    expect(await screen.findByText("Předplatné se nepodařilo načíst.")).toBeInTheDocument()
    expect(await screen.findByText("Platby se nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Zkusit znovu" })).toHaveLength(2)
  })

  // The app runs in StrictMode, whose second mount once left the page saying
  // "Dokončujeme platbu…" for good while the payment was decided.
  it("reports the payment under StrictMode too", async () => {
    const onCheckoutHandled = vi.fn()
    server({
      "GET subscription": () => json(200, NONE),
      "GET subscription/payments": () => json(200, []),
      "POST subscription/checkout/complete": () =>
        json(200, { outcome: "CANCELLED", purpose: "SUBSCRIPTION", subscription: NONE }),
    })
    await renderPage({ checkoutResult: "signed.result", onCheckoutHandled, isStrict: true })

    expect(await screen.findByText("Platbu jste zrušili, nic se nestrhlo.")).toBeInTheDocument()
    expect(screen.queryByText("Dokončujeme platbu…")).not.toBeInTheDocument()
    await waitFor(() => expect(onCheckoutHandled).toHaveBeenCalledTimes(1))
  })

  it("shows the card on file and leaves for the gateway to change it", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => json(200, [PAID]),
      "POST subscription/card": () => json(201, { redirectUrl: "http://gateway.test/verify" }),
    })
    await renderPage()

    expect(await screen.findByText("Platíte kartou končící 4242.")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Změnit kartu" }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/verify"))
    expect(sent).toContainEqual(
      expect.objectContaining({ method: "POST", path: "subscription/card" }),
    )
  })

  it("lets a cancelled subscription change its card too", async () => {
    server({
      "GET subscription": () => json(200, { ...ACTIVE, cancelAtPeriodEnd: true }),
      "GET subscription/payments": () => json(200, [PAID]),
    })
    await renderPage()

    expect(await screen.findByRole("button", { name: "Změnit kartu" })).toBeInTheDocument()
  })

  it("reports a changed card", async () => {
    server({
      "GET subscription": () => json(200, { ...ACTIVE, cardLast4: "0341" }),
      "GET subscription/payments": () => json(200, [PAID]),
      "POST subscription/checkout/complete": () =>
        json(200, {
          outcome: "SUCCEEDED",
          purpose: "CARD_CHANGE",
          subscription: { ...ACTIVE, cardLast4: "0341" },
        }),
    })
    await renderPage({ checkoutResult: "signed.result" })

    expect(
      await screen.findByText(
        "Karta je změněná, další měsíc se strhne z karty končící 0341. Ověřovací platbu jsme vám hned vrátili.",
      ),
    ).toBeInTheDocument()
  })

  it("reports a card that could not be verified", async () => {
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => json(200, [PAID]),
      "POST subscription/checkout/complete": () =>
        json(200, { outcome: "FAILED", purpose: "CARD_CHANGE", subscription: ACTIVE }),
    })
    await renderPage({ checkoutResult: "signed.result" })

    expect(
      await screen.findByText("Kartu se nepodařilo ověřit. Platíte dál původní kartou."),
    ).toBeInTheDocument()
  })

  it("lists a topping over the monthly limit among the payments, linked to its event", async () => {
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () =>
        json(200, [
          {
            ...PAID,
            id: "pay2",
            type: "EVENT_TOPPING",
            amount: 2900,
            periodStart: null,
            periodEnd: null,
            event: { id: "e1", title: "Čtvrteční florbal" },
          },
        ]),
    })
    await renderPage()

    expect(
      await screen.findByRole("link", { name: "Topování akce Čtvrteční florbal" }),
    ).toHaveAttribute("href", "/events/e1")
    expect(screen.getByText("29 Kč")).toBeInTheDocument()
  })

  it("lists a promotion over the monthly limit among the payments, linked to its event", async () => {
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () =>
        json(200, [
          {
            ...PAID,
            id: "pay3",
            type: "EVENT_PROMOTION",
            amount: 2900,
            periodStart: null,
            periodEnd: null,
            event: { id: "e2", title: "Nohejbal na Ladronce" },
          },
        ]),
    })
    await renderPage()

    expect(
      await screen.findByRole("link", { name: "Propagace akce Nohejbal na Ladronce" }),
    ).toHaveAttribute("href", "/events/e2")
  })
})
