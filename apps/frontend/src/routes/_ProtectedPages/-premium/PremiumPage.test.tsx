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
  number: "HH-2030-0000A1",
  cardLast4: "4242",
  type: "INITIAL",
  status: "SUCCEEDED",
  amount: 9900,
  currency: "CZK",
  periodStart: "2030-01-15T12:00:00.000Z",
  periodEnd: END,
  decidedAt: "2030-01-15T12:00:00.000Z",
  event: null,
}

// The page shows the last three and asks for no more.
const payments = (...items: unknown[]) =>
  json(200, { items: items.slice(0, 3), total: items.length, years: items.length ? [2030] : [] })

type Routes = Record<string, () => Response | Promise<Response>>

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
      "GET subscription/payments": () => payments(),
      "POST subscription/checkout": () => json(201, { redirectUrl: "http://gateway.test/pay" }),
    })
    await renderPage()

    // The promise, then what premium unlocks.
    expect(await screen.findByText("Více hraní, méně shánění")).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: "HobbyHub Premium" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Když hledáte, kde si zahrát" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Když akce pořádáte" })).toBeInTheDocument()
    expect(screen.queryByText("Využití v měsíci")).not.toBeInTheDocument()
    // At the top and at the end of the page; the bar of a phone has a shorter one.
    const [buy, ...others] = screen.getAllByRole("button", {
      name: /Předplatit za 99\sKč měsíčně/,
    })
    if (!buy) throw new Error("no way to buy premium")
    expect(others).toHaveLength(1)
    expect(screen.getByRole("button", { name: "Předplatit" })).toBeInTheDocument()
    await user.click(buy)

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
    expect(sent).toContainEqual(
      expect.objectContaining({ method: "POST", path: "subscription/checkout" }),
    )
    // No payments, nothing about them.
    expect(screen.queryByRole("heading", { name: "Platby" })).not.toBeInTheDocument()
  })

  it("tells a former member when premium ended and keeps their payments", async () => {
    server({
      "GET subscription": () =>
        json(200, { ...NONE, status: "EXPIRED", currentPeriodEnd: "2026-01-26T12:00:00.000Z" }),
      "GET subscription/payments": () => payments(PAID),
    })
    await renderPage()

    expect(await screen.findByText("Vaše premium skončilo 26. ledna 2026.")).toBeInTheDocument()
    expect(await screen.findByRole("heading", { name: "Platby" })).toBeInTheDocument()
  })

  it("says so when the payment cannot start", async () => {
    const user = userEvent.setup()
    server({
      "GET subscription": () => json(200, NONE),
      "GET subscription/payments": () => payments(),
      "POST subscription/checkout": () => json(500, {}),
    })
    await renderPage()

    const [buy] = await screen.findAllByRole("button", { name: /Předplatit za 99\sKč měsíčně/ })
    if (!buy) throw new Error("no way to buy premium")
    await user.click(buy)

    expect(await screen.findByRole("alert")).toHaveTextContent("Platbu se nepodařilo zahájit.")
    expect(goTo).not.toHaveBeenCalled()
  })

  it("puts the subscription of a member above what premium can do", async () => {
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => payments(PAID),
    })
    await renderPage()

    expect(await screen.findByRole("heading", { name: "Předplatné" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: "HobbyHub Premium" })).toBeInTheDocument()
    const headings = screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent)
    expect(headings).toEqual([
      "Tento měsíc vám zbývá",
      "Předplatné",
      "Platby",
      "Když hledáte, kde si zahrát",
      "Když akce pořádáte",
    ])
    expect(screen.queryByRole("button", { name: /^Předplatit/ })).not.toBeInTheDocument()
  })

  it("shows an active subscription with its payments, and cancels it after asking", async () => {
    const user = userEvent.setup()
    const sent = server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => payments(PAID),
      "POST subscription/cancel": () => json(200, { ...ACTIVE, cancelAtPeriodEnd: true }),
    })
    await renderPage()

    expect(await screen.findByText("Aktivní")).toBeInTheDocument()
    expect(screen.getByText("Platí do 15. února 2030")).toBeInTheDocument()
    expect(screen.getByText("Využití v měsíci")).toBeInTheDocument()
    expect(screen.queryByText("Co premium odemyká")).not.toBeInTheDocument()
    // What comes next, then what was paid; a paid payment needs no badge.
    expect(screen.getByText("Další platba 15. února 2030")).toBeInTheDocument()
    expect(screen.getByText(/^99\sKč z karty končící 4242$/)).toBeInTheDocument()
    expect(
      await screen.findByRole("button", { name: /Předplatné na měsíc.*karta •••• 4242/ }),
    ).toBeInTheDocument()
    expect(screen.queryByText("Zaplaceno")).not.toBeInTheDocument()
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
      "GET subscription/payments": () => payments(PAID),
    })
    await renderPage({
      cancelFacts: { goldCover: "Koruna", hasUnusedAllowance: true, hasRunningTopping: false },
    })
    await user.click(await screen.findByRole("button", { name: "Zrušit předplatné" }))

    const dialog = await screen.findByRole("dialog", { name: "Zrušit předplatné?" })
    const ends = within(dialog).getByRole("region", { name: "Co 15. února skončí" })
    // Everything the server refuses without premium, limits included.
    expect(within(ends).getAllByRole("listitem")).toHaveLength(12)
    for (const line of [
      "Volné místo budete moct hlídat jen u jedné akce.",
      "Novou soukromou akci už nevypíšete.",
      "Další skupinu nezaložíte, pokud už jednu vlastníte.",
    ]) {
      expect(within(ends).getByText(line)).toBeInTheDocument()
    }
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

  it("does not pretend premium is kept once the cancellation is on its way", async () => {
    const user = userEvent.setup()
    let answer: (response: Response) => void = () => undefined
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => payments(PAID),
      "POST subscription/cancel": () =>
        new Promise<Response>((resolve) => {
          answer = resolve
        }),
    })
    await renderPage()
    await user.click(await screen.findByRole("button", { name: "Zrušit předplatné" }))
    const dialog = await screen.findByRole("dialog", { name: "Zrušit předplatné?" })
    await user.click(within(dialog).getByRole("button", { name: "Zrušit předplatné" }))

    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Nechat si Premium" })).toBeDisabled(),
    )
    // Closed another way, and the cancellation fails meanwhile.
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    answer(json(500, {}))

    await user.click(screen.getByRole("button", { name: "Zrušit předplatné" }))
    expect(await screen.findByText(/^Předplatné se nepodařilo zrušit/)).toBeInTheDocument()
  })

  it("leaves out what is not known of the member", async () => {
    const user = userEvent.setup()
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () => payments(PAID),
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
      "GET subscription/payments": () => payments(PAID),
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
      "GET subscription/payments": () => payments(),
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
      "GET subscription/payments": () => payments(PAID),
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
      "GET subscription/payments": () => payments(PAID),
      "POST subscription/checkout/complete": () =>
        json(200, { outcome: "REFUNDED", purpose: "SUBSCRIPTION", subscription: ACTIVE }),
    })
    await renderPage({ checkoutResult: "signed.result" })

    expect(await screen.findByText(/^Premium už máte zaplacené z jiné platby/)).toBeInTheDocument()
  })

  it("reports a declined payment", async () => {
    server({
      "GET subscription": () => json(200, NONE),
      "GET subscription/payments": () => payments(),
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
      "GET subscription/payments": () => payments(),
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
      "GET subscription/payments": () => payments(PAID),
      "POST subscription/card": () => json(201, { redirectUrl: "http://gateway.test/verify" }),
    })
    await renderPage()

    expect(await screen.findByText(/z karty končící 4242$/)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Změnit kartu" }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/verify"))
    expect(sent).toContainEqual(
      expect.objectContaining({ method: "POST", path: "subscription/card" }),
    )
  })

  it("lets a cancelled subscription change its card too", async () => {
    server({
      "GET subscription": () => json(200, { ...ACTIVE, cancelAtPeriodEnd: true }),
      "GET subscription/payments": () => payments(PAID),
    })
    await renderPage()

    expect(await screen.findByRole("button", { name: "Změnit kartu" })).toBeInTheDocument()
  })

  it("reports a changed card", async () => {
    server({
      "GET subscription": () => json(200, { ...ACTIVE, cardLast4: "0341" }),
      "GET subscription/payments": () => payments(PAID),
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
      "GET subscription/payments": () => payments(PAID),
      "POST subscription/checkout/complete": () =>
        json(200, { outcome: "FAILED", purpose: "CARD_CHANGE", subscription: ACTIVE }),
    })
    await renderPage({ checkoutResult: "signed.result" })

    expect(
      await screen.findByText("Kartu se nepodařilo ověřit. Platíte dál původní kartou."),
    ).toBeInTheDocument()
  })

  it("opens the detail of a topping, linked to its event", async () => {
    const user = userEvent.setup()
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () =>
        payments({
          ...PAID,
          id: "pay2",
          type: "EVENT_TOPPING",
          amount: 2900,
          periodStart: null,
          periodEnd: null,
          event: { id: "e1", title: "Čtvrteční florbal", startAt: END },
        }),
    })
    await renderPage()

    await user.click(
      await screen.findByRole("button", { name: /Topování akce Čtvrteční florbal.*29\sKč/ }),
    )

    const sheet = await screen.findByRole("dialog", { name: "Topování akce Čtvrteční florbal" })
    expect(within(sheet).getByRole("link", { name: "Čtvrteční florbal" })).toHaveAttribute(
      "href",
      "/events/e1",
    )
  })

  it("leads to the whole history only when there is more than it shows", async () => {
    server({
      "GET subscription": () => json(200, ACTIVE),
      "GET subscription/payments": () =>
        payments(...["a", "b", "c", "d"].map((id) => ({ ...PAID, id }))),
    })
    await renderPage()

    expect(await screen.findByRole("link", { name: "Zobrazit celou historii" })).toHaveAttribute(
      "href",
      "/profile/settings/payments",
    )
    expect(screen.getAllByRole("button", { name: /Předplatné na měsíc/ })).toHaveLength(3)
  })

  it("says nothing of a next payment once the subscription is cancelled", async () => {
    server({
      "GET subscription": () => json(200, { ...ACTIVE, cancelAtPeriodEnd: true }),
      "GET subscription/payments": () => payments(PAID),
    })
    await renderPage()

    expect(await screen.findByRole("button", { name: /Předplatné na měsíc/ })).toBeInTheDocument()
    expect(screen.queryByText(/^Další platba/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Zobrazit celou historii" })).not.toBeInTheDocument()
    expect(screen.getByText("Platíte kartou končící 4242.")).toBeInTheDocument()
  })
})
