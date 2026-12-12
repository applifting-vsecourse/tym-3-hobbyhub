import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { PremiumMedal } from "@/components/hobbyhub/premium/PremiumBadge"

// #303, ADR-0041: the premium badge on the avatar.

describe("PremiumAvatar", () => {
  it("rings the avatar of someone with premium and says so in words", () => {
    render(
      <PremiumAvatar isPremium>
        <span>avatar</span>
      </PremiumAvatar>,
    )

    expect(screen.getByText("avatar")).toBeInTheDocument()
    expect(screen.getByText("HobbyHub Premium")).toBeInTheDocument()
    expect(screen.getByTitle("HobbyHub Premium")).toBeInTheDocument()
  })

  it("leaves the avatar as it is without premium", () => {
    const { container } = render(
      <PremiumAvatar isPremium={false}>
        <span>avatar</span>
      </PremiumAvatar>,
    )

    expect(container.innerHTML).toBe("<span>avatar</span>")
  })
})

describe("PremiumMedal", () => {
  it("stands alone after a name that has no avatar", () => {
    render(<PremiumMedal surface="dark" />)

    expect(screen.getByText("HobbyHub Premium")).toHaveClass("sr-only")
  })
})
