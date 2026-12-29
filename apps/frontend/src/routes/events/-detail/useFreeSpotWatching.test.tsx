import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { WatchLimitError } from "@/features/event-interest/api/eventInterest"

import { useFreeSpotWatching } from "./useFreeSpotWatching"

const { watchFreeSpot } = vi.hoisted(() => ({ watchFreeSpot: vi.fn() }))
vi.mock("@/features/event-interest/api/eventInterest", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  watchFreeSpot,
}))

const watched = [
  { id: "e2", title: "Páteční basketbal", startAt: new Date("2030-01-02T18:00:00Z") },
]

const open = () => {
  const queryClient = new QueryClient()
  return renderHook(({ eventId }) => useFreeSpotWatching(eventId, "u1"), {
    initialProps: { eventId: "e1" },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
}

describe("useFreeSpotWatching", () => {
  beforeEach(() => {
    watchFreeSpot.mockReset()
  })

  it("says what is watched already until the person swaps it", async () => {
    watchFreeSpot.mockRejectedValueOnce(new WatchLimitError(watched)).mockResolvedValue(undefined)
    const { result } = open()
    expect(result.current.watchedElsewhere).toBeNull()

    act(() => result.current.setWatching(true))
    await waitFor(() => expect(result.current.watchedElsewhere).toEqual(watched))

    act(() => result.current.watchInsteadOf("e2"))
    await waitFor(() => expect(result.current.watchedElsewhere).toBeNull())
    expect(watchFreeSpot).toHaveBeenLastCalledWith("e1", "e2")
  })

  it("leaves everything as it was once the person closes the window", async () => {
    watchFreeSpot.mockRejectedValue(new WatchLimitError(watched))
    const { result } = open()
    act(() => result.current.setWatching(true))
    await waitFor(() => expect(result.current.watchedElsewhere).toEqual(watched))

    act(() => result.current.dismissLimit())

    await waitFor(() => expect(result.current.watchedElsewhere).toBeNull())
    expect(watchFreeSpot).toHaveBeenCalledOnce()
  })

  // A similar event opens in the same page.
  it("does not carry the refusal over to another event", async () => {
    watchFreeSpot.mockRejectedValue(new WatchLimitError(watched))
    const { result, rerender } = open()
    act(() => result.current.setWatching(true))
    await waitFor(() => expect(result.current.watchedElsewhere).toEqual(watched))

    rerender({ eventId: "e3" })

    expect(result.current.watchedElsewhere).toBeNull()
  })
})
