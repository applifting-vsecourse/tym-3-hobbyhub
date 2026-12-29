import { render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import { GearAd } from "@/features/gear-ad/components/GearAd"
import { GearPrompt } from "@/features/gear-ad/components/GearPrompt"
import { gearOfferOf, type GearActivity } from "@/features/gear-ad/lib/gearOffers"

const offerOf = (activity: GearActivity) => gearOfferOf(activity)!
const POOL = "https://www.decathlon.cz/vsechny-sporty/plavani"

const expectOutbound = (link: HTMLElement, href: string) => {
  expect(link).toHaveAttribute("href", href)
  expect(link).toHaveAttribute("target", "_blank")
  expect(link).toHaveAttribute("rel", "noopener noreferrer sponsored")
}

afterEach(async () => {
  await i18n.changeLanguage("cs")
})

describe("GearAd", () => {
  it("names the sport, says it is an ad and links the products out", () => {
    render(<GearAd offer={offerOf("plavani")} />)

    const ad = screen.getByRole("region", { name: "Výbava na plavání" })
    expect(within(ad).getByText("Ukázka reklamy")).toBeInTheDocument()
    expect(within(ad).getAllByRole("listitem")).toHaveLength(3)
    expectOutbound(
      within(ad).getByRole("link", { name: "Plavecká čepice Decathlon (otevře se v novém okně)" }),
      `${POOL}/plavecke-cepice-do-bazenu`,
    )
    expect(within(ad).getByRole("link", { name: /Plavecké brýle/ })).toBeInTheDocument()
    expect(within(ad).getByRole("link", { name: /Pantofle k bazénu/ })).toBeInTheDocument()
    expectOutbound(within(ad).getByRole("link", { name: /Vše na plavání v Decathlonu/ }), POOL)
    expect(
      within(ad).getByText("Obrázky jsou ilustrační. HobbyHub není partnerem Decathlonu."),
    ).toBeInTheDocument()
  })

  it("keeps its place out of sight while concealed", () => {
    render(
      <GearAd
        offer={offerOf("plavani")}
        isConcealed
      />,
    )

    expect(screen.getByRole("region", { name: "Výbava na plavání" })).toHaveClass("opacity-0")
  })

  it("follows the activity", () => {
    render(<GearAd offer={offerOf("fotbal")} />)

    expect(screen.getByRole("heading", { name: "Výbava na fotbal" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Kopačky/ })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Vše na fotbal v Decathlonu/ })).toBeInTheDocument()
  })

  it("speaks English", async () => {
    await i18n.changeLanguage("en")
    render(<GearAd offer={offerOf("plavani")} />)

    expect(screen.getByRole("heading", { name: "Gear for swimming" })).toBeInTheDocument()
    expect(screen.getByText("Sample ad")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /^Swimming cap/ })).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /Everything for swimming at Decathlon/ }),
    ).toBeInTheDocument()
    expect(screen.getByText(/HobbyHub is not a partner of Decathlon/)).toBeInTheDocument()
  })
})

describe("GearPrompt", () => {
  it("asks about the gear with one link out", () => {
    render(<GearPrompt offer={offerOf("plavani")} />)

    const ad = screen.getByRole("region", { name: "Máš výbavu na plavání?" })
    expect(within(ad).getByText("Ukázka reklamy")).toBeInTheDocument()
    expect(ad.querySelectorAll("img")).toHaveLength(3)
    expect(within(ad).getAllByRole("link")).toHaveLength(1)
    expectOutbound(within(ad).getByRole("link", { name: /Vybrat v Decathlonu/ }), POOL)
    expect(within(ad).getByText(/HobbyHub není partnerem Decathlonu/)).toBeInTheDocument()
  })
})
