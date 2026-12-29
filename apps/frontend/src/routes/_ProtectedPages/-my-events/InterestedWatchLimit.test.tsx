import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { WatchLimitError } from "@/features/event-interest/api/eventInterest"
import { useToggleFreeSpotWatch } from "@/features/event-interest/hooks/useToggleFreeSpotWatch"
import { rememberPremiumReturn, settlePremiumReturn } from "@/features/premium/lib/premiumReturn"

import { InterestedWatchLimit } from "./InterestedWatchLimit"

const { watchFreeSpot } = vi.hoisted(() => ({ watchFreeSpot: vi.fn() }))
vi.mock("@/features/event-interest/api/eventInterest", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  watchFreeSpot,
}))

function List() {
  const toggleWatch = useToggleFreeSpotWatch("u1")
  return (
    <>
      <button onClick={() => toggleWatch.mutate({ eventId: "e1", shouldWatch: true })}>
        Řádek
      </button>
      <InterestedWatchLimit toggleWatch={toggleWatch} />
    </>
  )
}

const renderList = () =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <List />
    </QueryClientProvider>,
  )

beforeEach(() => {
  sessionStorage.clear()
  watchFreeSpot.mockReset().mockResolvedValue(undefined)
})

describe("InterestedWatchLimit", () => {
  // The window closes first, which drops the refusal the swap comes from.
  it("swaps the watched event for the row the person tapped", async () => {
    const watched = [{ id: "e2", title: "Páteční basketbal", startAt: new Date() }]
    watchFreeSpot.mockRejectedValueOnce(new WatchLimitError(watched))
    await renderList()

    await userEvent.click(screen.getByRole("button", { name: "Řádek" }))
    await userEvent.click(await screen.findByRole("button", { name: "Hlídat radši tuhle" }))

    await vi.waitFor(() => expect(watchFreeSpot).toHaveBeenLastCalledWith("e1", "e2"))
  })

  it("watches that row by itself once it is paid for", async () => {
    rememberPremiumReturn({ path: "/", feature: "watchMore", draft: "e1" })
    settlePremiumReturn("SUCCEEDED")
    await renderList()

    await vi.waitFor(() => expect(watchFreeSpot).toHaveBeenCalledExactlyOnceWith("e1", undefined))
  })

  it("watches nothing when the payment did not go through", async () => {
    rememberPremiumReturn({ path: "/", feature: "watchMore", draft: "e1" })
    settlePremiumReturn("FAILED")
    await renderList()

    expect(watchFreeSpot).not.toHaveBeenCalled()
  })
})
