import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PremiumBenefits } from "@/features/premium/components/PremiumBenefits"

describe("PremiumBenefits", () => {
  it("says the app has no ads with premium", () => {
    render(<PremiumBenefits />)

    expect(screen.getByRole("region", { name: "Co premium odemyká" })).toHaveTextContent(
      "Aplikace bude bez reklam.",
    )
  })
})
