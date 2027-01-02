import { screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { PremiumTour } from "@/features/premium/components/tour/PremiumTour"
import { BENEFIT_OF_FEATURE, TOUR_LINKS, tourAnchor } from "@/features/premium/lib/premiumTour"

const renderTour = (isMember: boolean) =>
  renderWithRouter(
    <PremiumTour
      name="CaffeinatedDuck"
      image={null}
      isMember={isMember}
    />,
  )

describe("PremiumTour", () => {
  it("tells someone without premium what they have now, in a whole sentence each", async () => {
    await renderTour(false)

    const benefits = screen.getAllByRole("article")
    expect(benefits).toHaveLength(Object.keys(TOUR_LINKS).length)
    for (const benefit of benefits) {
      expect(within(benefit).getByText(/^Bez Premium [^:]+\.$/)).toBeInTheDocument()
    }
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("leads a member to each feature instead", async () => {
    await renderTour(true)

    expect(screen.queryByText(/^Bez Premium/)).not.toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(Object.keys(TOUR_LINKS).length)
    expect(screen.getByRole("link", { name: "Vybrat obálku" })).toHaveAttribute(
      "href",
      "/profile/edit",
    )
    expect(screen.getByRole("link", { name: "Proběhlé akce" })).toHaveAttribute(
      "href",
      "/my-events/history?role=host",
    )
  })

  it("keeps the pictures away from screen readers and the keyboard", async () => {
    await renderTour(false)

    // The picture of the partner card has buttons, the one of the profile the name.
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
    expect(screen.getByText("CaffeinatedDuck").closest("[inert]")).toHaveAttribute(
      "aria-hidden",
      "true",
    )
  })

  it("keeps the picture of the list to the order of the events", async () => {
    await renderTour(false)

    const toppings = document.getElementById(tourAnchor("toppings"))
    if (!toppings) throw new Error("no toppings on the page")
    expect(within(toppings).getByText(/^Nedělní volejbal/)).toBeInTheDocument()
    expect(within(toppings).queryByText(/^chybí|minimum splněno/)).not.toBeInTheDocument()
  })

  it("goes to the benefit the address names", async () => {
    const { router } = await renderTour(false)
    const benefit = document.getElementById("benefit-statistics")
    if (!benefit) throw new Error("no statistics on the page")
    // jsdom does not scroll; the element's own function hides the stub of the setup.
    const scrollIntoView = vi.fn()
    Object.defineProperty(benefit, "scrollIntoView", { value: scrollIntoView })

    router.history.push(`/#${tourAnchor(BENEFIT_OF_FEATURE.statistics)}`)

    await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
  })

  it("has a benefit on the page for every feature that is offered", async () => {
    await renderTour(false)

    for (const benefit of Object.values(BENEFIT_OF_FEATURE)) {
      expect(document.getElementById(tourAnchor(benefit))).toBeInTheDocument()
    }
  })
})
