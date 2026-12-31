import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { PremiumQuestions } from "@/features/premium/components/tour/PremiumQuestions"

describe("PremiumQuestions", () => {
  it("opens with how it is paid and answers the others on a click", async () => {
    const user = userEvent.setup()
    render(<PremiumQuestions />)

    expect(screen.getByText(/Předplatné se samo obnovuje/)).toBeVisible()
    expect(screen.queryByText(/peníze se nevracejí/)).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Můžu ho kdykoli zrušit?" }))

    expect(screen.getByText(/peníze se nevracejí/)).toBeVisible()
  })
})
