import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type {
  PartnerAllowance,
  PartnerCard,
  PartnerSettings,
} from "@/features/partner/api/partnerSchemas"
import { PartnerFinder } from "@/features/partner/components/PartnerFinder"

const { get, put, post } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, put, post },
}))

const reply = (body: unknown) => ({ json: () => Promise.resolve(body) })

const SETTINGS: PartnerSettings = {
  isEnabled: true,
  showsGender: false,
  hasGender: true,
  hasHome: true,
}
const ALLOWANCE: PartnerAllowance = {
  likesLeft: 20,
  likesPerDay: 20,
  resetsAt: new Date("2026-12-07T00:00:00+01:00"),
}
const card = (id: string, name: string): PartnerCard => ({
  id,
  name,
  image: null,
  cover: null,
  bio: "Hraju každý týden.",
  sharedActivities: [
    {
      activity: { id: "a1", name: "Tenis", icon: "tenis" },
      level: { id: "l1", name: "Pokročilý" },
    },
  ],
  distance: "UP_TO_15",
  sharedGroups: [{ id: "g1", name: "Tenis Praha" }],
  gender: null,
})

const serve = (settings: PartnerSettings, deck?: { cards: PartnerCard[]; allowance?: object }) =>
  get.mockImplementation((url: string) =>
    url === "partners/settings"
      ? reply(settings)
      : reply({ settings, allowance: ALLOWANCE, cards: [], ...deck }),
  )

const renderFinder = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onGenderChange = vi.fn()
  const renderSafety = vi.fn(() => null)
  await renderWithRouter(
    <QueryClientProvider client={client}>
      <PartnerFinder
        gender={undefined}
        onGenderChange={onGenderChange}
        viewer={{ name: "Andrej", image: null }}
        activityLabel={(activity) => activity.name}
        renderSafety={renderSafety}
        premiumBenefits={<p>Výhody premium</p>}
        renderPremiumOffer={({ isOpen }) =>
          isOpen ? (
            <div
              role="dialog"
              aria-label="Nabídka premium"
            />
          ) : null
        }
      />
    </QueryClientProvider>,
  )
  return { onGenderChange, renderSafety }
}

describe("PartnerFinder", () => {
  beforeEach(() => {
    get.mockReset()
    put.mockReset()
    post.mockReset()
  })

  it("shows the card with only what it may say: band, shared activities and groups", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra"), card("u3", "Jan")] })
    await renderFinder()

    const article = await screen.findByRole("article", { name: "Petra" })
    expect(article).toHaveTextContent("5–15 km")
    expect(article).toHaveTextContent("Tenis")
    expect(article).toHaveTextContent("Pokročilý")
    expect(article).toHaveTextContent("Tenis Praha")
    // No count of events, the history is for friends only.
    expect(article).not.toHaveTextContent(/akc/)
    expect(screen.getByText("Přejeďte doleva nebo doprava, nebo použijte tlačítka")).toBeVisible()
    expect(screen.getByText(/Dnes ještě 20 swipů vpravo, denně jich máte 20/)).toBeVisible()
  })

  it("sends a like from the button and moves to the next card", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra"), card("u3", "Jan")] })
    post.mockReturnValue(reply({ result: "LIKED", allowance: { ...ALLOWANCE, likesLeft: 19 } }))
    await renderFinder()

    await userEvent.click(await screen.findByRole("button", { name: "Chci hrát spolu: Petra" }))

    expect(post).toHaveBeenCalledWith("partners/u2/swipe", { json: { direction: "LIKE" } })
    expect(await screen.findByRole("article", { name: "Jan" })).toBeVisible()
    expect(screen.getByText(/Dnes ještě 19 swipů vpravo/)).toBeVisible()
    expect(screen.queryByRole("dialog", { name: "Nabídka premium" })).not.toBeInTheDocument()
  })

  it("shows the match when the other one wanted to play too", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra"), card("u3", "Jan")] })
    post.mockReturnValue(reply({ result: "MATCHED", allowance: ALLOWANCE }))
    await renderFinder()

    await userEvent.click(await screen.findByRole("button", { name: "Chci hrát spolu: Petra" }))

    expect(await screen.findByRole("heading", { name: "Chcete hrát spolu!" })).toBeVisible()
    expect(screen.getByRole("link", { name: "Zobrazit profil" })).toHaveAttribute(
      "href",
      "/profile/u2",
    )
    await userEvent.click(screen.getByRole("button", { name: "Hledat dál" }))
    expect(await screen.findByRole("article", { name: "Jan" })).toBeVisible()
  })

  it("stops the deck under a blur with the way to premium once today's likes are gone", async () => {
    serve(SETTINGS, {
      cards: [card("u2", "Petra")],
      allowance: { ...ALLOWANCE, likesLeft: 0 },
    })
    await renderFinder()

    expect(await screen.findByRole("heading", { name: "Dnešních 20 swipů je pryč" })).toBeVisible()
    expect(screen.getByText("Výhody premium")).toBeVisible()
    // No one's data behind the blur.
    expect(screen.queryByText("Petra")).not.toBeInTheDocument()
    // Coming back at the limit does not push the offer; the button opens it.
    expect(screen.queryByRole("dialog", { name: "Nabídka premium" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Získat Premium/ }))
    expect(screen.getByRole("dialog", { name: "Nabídka premium" })).toBeInTheDocument()
  })

  it("offers premium the moment a like uses today's last one", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra"), card("u3", "Jan")] })
    post.mockReturnValue(reply({ result: "LIKED", allowance: { ...ALLOWANCE, likesLeft: 0 } }))
    await renderFinder()

    await userEvent.click(await screen.findByRole("button", { name: "Chci hrát spolu: Petra" }))

    expect(await screen.findByRole("dialog", { name: "Nabídka premium" })).toBeInTheDocument()
  })

  it("offers premium only after the match the last like made", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra"), card("u3", "Jan")] })
    post.mockImplementation(() => {
      serve(SETTINGS, { cards: [card("u3", "Jan")], allowance: { ...ALLOWANCE, likesLeft: 0 } })
      return reply({ result: "MATCHED", allowance: { ...ALLOWANCE, likesLeft: 0 } })
    })
    await renderFinder()

    await userEvent.click(await screen.findByRole("button", { name: "Chci hrát spolu: Petra" }))
    expect(await screen.findByRole("heading", { name: "Chcete hrát spolu!" })).toBeVisible()
    expect(screen.queryByRole("dialog", { name: "Nabídka premium" })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Hledat dál" }))
    expect(await screen.findByRole("dialog", { name: "Nabídka premium" })).toBeInTheDocument()
  })

  it("asks for consent first and loads no deck while switched off", async () => {
    serve({ ...SETTINGS, isEnabled: false })
    put.mockReturnValue(reply(SETTINGS))
    await renderFinder()

    expect(await screen.findByRole("dialog", { name: "Zapnout Najdi parťáka" })).toBeVisible()
    expect(get).not.toHaveBeenCalledWith("partners/deck", expect.anything())

    await userEvent.click(screen.getByRole("button", { name: "Zapnout a začít hledat" }))
    expect(put).toHaveBeenCalledWith("partners/settings", {
      json: { isEnabled: true, showsGender: false },
    })
  })

  it("asks for a home address before the deck", async () => {
    serve({ ...SETTINGS, hasHome: false })
    await renderFinder()

    expect(await screen.findByRole("heading", { name: "Chybí vám domovská adresa" })).toBeVisible()
    expect(screen.getByRole("link", { name: "Doplnit adresu" })).toHaveAttribute(
      "href",
      "/profile/settings/privacy",
    )
  })

  it("says so when nobody else is around", async () => {
    serve(SETTINGS, { cards: [] })
    await renderFinder()

    expect(await screen.findByRole("heading", { name: "Pro teď nikdo další" })).toBeVisible()
  })

  it("locks the gender filter for someone who does not show their own", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra")] })
    await renderFinder()

    await userEvent.click(await screen.findByRole("button", { name: "Filtr a nastavení" }))

    expect(await screen.findByRole("radio", { name: "Jen ženy" })).toBeDisabled()
    expect(screen.getByRole("radio", { name: "Všechny" })).toBeChecked()
    expect(
      screen.getByText("Filtr podle pohlaví je dostupný jen těm, kdo tento údaj sami sdílejí."),
    ).toBeVisible()
    expect(
      screen.getByRole("switch", { name: "Zobrazit ostatním, zda jsem muž, nebo žena" }),
    ).not.toBeChecked()
    expect(
      screen.getByText("Údaj bude na vaší kartě a vy budete moct filtrovat podle pohlaví."),
    ).toBeVisible()
  })

  it("filters by gender for someone who shows their own", async () => {
    serve({ ...SETTINGS, showsGender: true }, { cards: [card("u2", "Petra")] })
    const { onGenderChange } = await renderFinder()

    await userEvent.click(await screen.findByRole("button", { name: "Filtr a nastavení" }))
    await userEvent.click(await screen.findByRole("radio", { name: "Jen ženy" }))
    await userEvent.click(screen.getByRole("button", { name: "Použít" }))

    await waitFor(() => expect(onGenderChange).toHaveBeenCalledWith("FEMALE"))
  })

  it("opens the report sheet of the person from the card's menu", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra")] })
    const { renderSafety } = await renderFinder()

    await userEvent.click(await screen.findByRole("button", { name: "Další možnosti: Petra" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Nahlásit" }))

    expect(renderSafety).toHaveBeenLastCalledWith(
      { id: "u2", name: "Petra" },
      "report",
      expect.objectContaining({ isOpen: true }),
    )
  })

  // The menu's items sit in a portal, yet React bubbles their events up to the
  // draggable card: a capture there swallowed the click on "Nahlásit".
  it("does not start a drag from the card's menu", async () => {
    serve(SETTINGS, { cards: [card("u2", "Petra")] })
    await renderFinder()
    const capture = vi.spyOn(HTMLElement.prototype, "setPointerCapture")

    await userEvent.click(await screen.findByRole("button", { name: "Další možnosti: Petra" }))
    fireEvent.pointerDown(await screen.findByRole("menuitem", { name: "Nahlásit" }), {
      pointerId: 1,
    })

    expect(capture).not.toHaveBeenCalled()
    capture.mockRestore()
  })
})
