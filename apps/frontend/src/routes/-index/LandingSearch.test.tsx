import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { LandingSearch } from "@/routes/-index/LandingSearch"
import { renderWithRouter } from "@/test/renderWithRouter"

describe("LandingSearch", () => {
  it("opens the event list with what was typed", async () => {
    const user = userEvent.setup()
    const { router } = await renderWithRouter(<LandingSearch />)

    await user.type(screen.getByRole("searchbox", { name: "Hledat akce" }), " volejbal {Enter}")

    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/events"))
    expect(router.state.location.search).toMatchObject({ q: "volejbal" })
  })

  it("opens it by the button too, with every event when nothing was typed", async () => {
    const user = userEvent.setup()
    const { router } = await renderWithRouter(<LandingSearch />)

    await user.click(screen.getByRole("button", { name: "Hledat" }))

    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/events"))
    expect(router.state.location.search).not.toHaveProperty("q")
  })
})
