import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { WaitingCoverNote } from "@/features/profile/components/ProfileView/WaitingCoverNote"

describe("WaitingCoverNote", () => {
  it("names the gold cover that waits and leads to premium", async () => {
    await renderWithRouter(<WaitingCoverNote cover="premium-koruna" />)

    expect(screen.getByText(/Koruna/)).toBeInTheDocument()
    expect(screen.getByRole("link")).toHaveAttribute("href", "/premium")
  })

  it.each([null, undefined, "sachy"])("says nothing for %s", async (cover) => {
    await renderWithRouter(<WaitingCoverNote cover={cover} />)

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })
})
