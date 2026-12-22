import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { LandingSearch } from "@/routes/-index/LandingSearch"
import { renderWithRouter } from "@/test/renderWithRouter"

import { activitiesQueryOptions } from "@/features/activity/api/activitiesQueryOptions"

const renderSearch = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  queryClient.setQueryData(activitiesQueryOptions().queryKey, [])
  return renderWithRouter(
    <QueryClientProvider client={queryClient}>
      <LandingSearch />
    </QueryClientProvider>,
  )
}

describe("LandingSearch", () => {
  it("opens the event list with what was typed", async () => {
    const user = userEvent.setup()
    const { router } = await renderSearch()

    await user.type(screen.getByRole("searchbox", { name: "Hledat akce" }), " volejbal {Enter}")

    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/events"))
    expect(router.state.location.search).toMatchObject({ q: "volejbal" })
  })

  it("opens the filters and takes the place along with the text", async () => {
    const user = userEvent.setup()
    const { router } = await renderSearch()

    await user.type(screen.getByRole("searchbox", { name: "Hledat akce" }), "šachy")
    await user.click(screen.getByRole("button", { name: "Filtry" }))
    await user.type(await screen.findByRole("textbox", { name: "Lokalita" }), "Brno")
    await user.click(screen.getByRole("button", { name: "Zobrazit výsledky" }))

    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/events"))
    expect(router.state.location.search).toMatchObject({ q: "šachy", location: "Brno" })
  })
})
