import { useState, type ComponentProps } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Heart } from "lucide-react"
import { useForm } from "react-hook-form"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AppForm } from "@/components/form/AppForm"
import { goTo } from "@/lib/redirect"
import { AWAY_PATH, renderWithRouter } from "@/test/renderWithRouter"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import { peekPremiumReturn, settlePremiumReturn } from "@/features/premium/lib/premiumReturn"

vi.mock("@/lib/redirect", () => ({ goTo: vi.fn() }))

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const NONE = {
  isPremium: false,
  status: "NONE",
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [],
}

const server = (checkout: () => Response) =>
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname
      if (request.method === "GET" && path.endsWith("/subscription")) {
        return Promise.resolve(json(200, NONE))
      }
      if (request.method === "POST" && path.endsWith("/subscription/checkout")) {
        return Promise.resolve(checkout())
      }
      return Promise.resolve(json(404, {}))
    }),
  )

const renderSheet = (props: Partial<ComponentProps<typeof PremiumOfferSheet>> = {}) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PremiumOfferSheet
        isOpen
        onOpenChange={() => undefined}
        feature="private"
        title="Soukromá akce"
        figure="Jen pro zvané"
        text="uvidí ji jen lidé se zvacím odkazem"
        facts={[{ icon: Heart, text: "Akce nebude v seznamu." }]}
        {...props}
      />
    </QueryClientProvider>,
  )

/** A form with the offer beside it, as on the page of a new event. */
function FormWithOffer() {
  const form = useForm({ defaultValues: { title: "" } })
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  return (
    <AppForm
      form={form}
      onSubmit={() => undefined}
    >
      <input
        aria-label="Název"
        {...form.register("title")}
      />
      <button
        type="button"
        onClick={() => setIsOfferOpen(true)}
      >
        Nabídka
      </button>
      <PremiumOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
        feature="events"
        title="Máte vypsané"
        figure="3 akce ze 3"
        text="Další vytvoříte s Premium."
        getDraft={() => form.getValues()}
        onLeave={() => form.reset(form.getValues())}
      />
    </AppForm>
  )
}

const renderFormWithOffer = async () => {
  const page = await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FormWithOffer />
    </QueryClientProvider>,
  )
  await userEvent.type(screen.getByLabelText("Název"), "Volejbal")
  await userEvent.click(screen.getByRole("button", { name: "Nabídka" }))
  return page
}

const subscribe = async () =>
  userEvent.click(await screen.findByRole("button", { name: /Předplatit za 99\sKč/ }))

beforeEach(() => {
  vi.mocked(goTo).mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe("PremiumOfferSheet", () => {
  it("says what the feature does and what premium costs", async () => {
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    await renderSheet()

    expect(screen.getByText("Jen pro zvané")).toBeInTheDocument()
    expect(screen.getByText("Akce nebude v seznamu.")).toBeInTheDocument()
    expect(screen.getByText("Aplikace bude bez reklam.")).toBeInTheDocument()
    expect(
      await screen.findByRole("button", { name: /Předplatit za 99\sKč měsíčně/ }),
    ).toBeInTheDocument()
    expect(screen.getByText(/součást HobbyHub Premium za 99\sKč měsíčně/)).toBeInTheDocument()
  })

  it("opens everything premium offers in a new window, keeping this page", async () => {
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    await renderSheet()

    const more = screen.getByRole("link", { name: /Co všechno premium umí/ })
    expect(more).toHaveAttribute("href", "/premium#benefit-private")
    expect(more).toHaveAttribute("target", "_blank")
    expect(more).toHaveAccessibleName(/otevře se v novém okně/)
  })

  it("goes to the payment and remembers the way back with the draft", async () => {
    const user = userEvent.setup()
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    const onLeave = vi.fn()
    await renderSheet({ getDraft: () => ({ title: "Volejbal" }), onLeave })

    await user.click(await screen.findByRole("button", { name: /Předplatit za 99\sKč/ }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
    expect(onLeave).toHaveBeenCalledTimes(1)
    expect(settlePremiumReturn("SUCCEEDED")?.path).toBe("/")
    expect(peekPremiumReturn("/", "private")).toMatchObject({ draft: { title: "Volejbal" } })
  })

  it("goes to the payment from a gold button too, with the price still said", async () => {
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    await renderSheet({ goldLabel: "Hlídat obě s Premium" })

    expect(await screen.findByText(/HobbyHub Premium za 99\sKč měsíčně/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Předplatit/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Hlídat obě s Premium" }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("http://gateway.test/pay"))
  })

  it("is called by the whole sentence when the title and the figure make one", async () => {
    server(() => json(500, {}))
    await renderSheet({ title: "Máte vypsané", figure: "3 akce ze 3", isFigureInTitle: true })

    expect(screen.getByRole("dialog", { name: "Máte vypsané 3 akce ze 3" })).toBeInTheDocument()
  })

  it("says so when the payment cannot start", async () => {
    const user = userEvent.setup()
    server(() => json(500, {}))
    const onLeave = vi.fn()
    await renderSheet({ onLeave })

    await user.click(await screen.findByRole("button", { name: /Předplatit za 99\sKč/ }))

    expect(await screen.findByText(/Platbu se nepodařilo zahájit/)).toBeInTheDocument()
    expect(goTo).not.toHaveBeenCalled()
    expect(onLeave).not.toHaveBeenCalled()
  })

  it("keeps the form asking about unsaved changes when the payment cannot start", async () => {
    server(() => json(500, {}))
    const { navigateAway, router } = await renderFormWithOffer()
    await subscribe()
    await screen.findByText(/Platbu se nepodařilo zahájit/)

    navigateAway()

    expect(await screen.findByRole("dialog", { name: "Opustit stránku?" })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/")
  })

  it("lets the form go without asking by the time it leaves for the payment", async () => {
    server(() => json(201, { redirectUrl: "http://gateway.test/pay" }))
    const { navigateAway, router } = await renderFormWithOffer()
    vi.mocked(goTo).mockImplementation(navigateAway)

    await subscribe()

    await waitFor(() => expect(router.state.location.pathname).toBe(AWAY_PATH))
    expect(screen.queryByRole("dialog", { name: "Opustit stránku?" })).not.toBeInTheDocument()
  })
})
