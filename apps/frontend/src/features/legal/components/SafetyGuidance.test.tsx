import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { SafetyGuidance } from "@/features/legal/components/SafetyGuidance"

describe("SafetyGuidance", () => {
  it("lists the advice under its headings", async () => {
    await renderWithRouter(<SafetyGuidance />)

    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument()
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(3)
    expect(screen.getByText(/112/)).toBeInTheDocument()
  })
})
