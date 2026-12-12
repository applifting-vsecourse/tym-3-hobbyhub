import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

describe("PremiumButton", () => {
  it("is a button that says it is premium, not only by its looks", async () => {
    const onClick = vi.fn()
    render(<PremiumButton onClick={onClick}>Propagovat akci</PremiumButton>)

    await userEvent.click(screen.getByRole("button", { name: "Propagovat akci (funkce Premium)" }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it("gives the look, the crown and the hint to a link", () => {
    render(
      <PremiumButton asChild>
        <a href="/premium">Najít parťáka</a>
      </PremiumButton>,
    )

    const link = screen.getByRole("link", { name: "Najít parťáka (funkce Premium)" })
    expect(link).toHaveAttribute("href", "/premium")
    expect(link).toHaveClass("border-premium")
    expect(link.querySelector("svg")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("turns its gold around on the dark surface", () => {
    render(<PremiumButton surface="dark">Topovat akci</PremiumButton>)

    expect(screen.getByRole("button")).toHaveClass("border-premium-inverse")
    expect(screen.getByRole("button")).not.toHaveClass("border-premium")
  })

  it("leaves the hint out where it leads to premium itself", () => {
    render(<PremiumButton hasHint={false}>Spravovat předplatné</PremiumButton>)

    expect(screen.getByRole("button", { name: "Spravovat předplatné" })).toBeInTheDocument()
  })

  it("can be disabled", () => {
    render(<PremiumButton disabled>Topovat akci</PremiumButton>)

    expect(screen.getByRole("button")).toBeDisabled()
  })
})
