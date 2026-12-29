import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PremiumBenefits } from "@/features/premium/components/PremiumBenefits"

describe("PremiumBenefits", () => {
  it("tells the players and the organizers apart", () => {
    render(<PremiumBenefits />)

    const [players, organizers] = screen.getAllByRole("region")
    if (!players || !organizers) throw new Error("two groups expected")
    expect(within(players).getAllByRole("listitem")).toHaveLength(6)
    expect(within(organizers).getAllByRole("listitem")).toHaveLength(6)
    expect(within(players).getByText(/15 minut/)).toBeInTheDocument()
  })

  it("says the app has no ads with premium", () => {
    render(<PremiumBenefits />)

    expect(screen.getByText("Aplikace bude bez reklam.")).toBeInTheDocument()
  })
})
