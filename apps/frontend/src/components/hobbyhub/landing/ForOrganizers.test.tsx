import { screen, within } from "@testing-library/react"

import { ForOrganizers } from "@/components/hobbyhub/landing/ForOrganizers"
import { renderWithRouter } from "@/test/renderWithRouter"

describe("ForOrganizers", () => {
  it("lists the three steps of hosting, from the event to the full team", async () => {
    await renderWithRouter(<ForOrganizers />)

    const steps = within(screen.getByRole("list")).getAllByRole("listitem")

    expect(
      steps.map((step) => within(step).getByRole("heading", { level: 3 }).textContent),
    ).toEqual(["Vypiš akci", "Potvrď, kdo se hlásí", "Hrajte v plném počtu"])
  })

  it("draws the field as one picture with its name", async () => {
    await renderWithRouter(<ForOrganizers />)

    expect(
      screen.getByRole("img", { name: "Hřiště se sedmi hráči a jedním volným místem" }),
    ).toBeInTheDocument()
  })

  it("leads to a new event from inside the frame", async () => {
    await renderWithRouter(<ForOrganizers />)

    expect(screen.getByRole("link", { name: "Přidat akci" })).toHaveAttribute("href", "/events/new")
  })
})
