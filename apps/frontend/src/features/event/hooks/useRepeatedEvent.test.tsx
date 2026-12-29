import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useRepeatedEvent } from "@/features/event/hooks/useRepeatedEvent"

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  retryPremium.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const retryPremium = vi.fn()

const renderRepeated = (
  eventId: string | undefined,
  isPremium: boolean | undefined,
  isPremiumError = false,
) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const premium = { isPremium, isError: isPremiumError, retry: retryPremium }
  return renderHook(() => useRepeatedEvent(eventId, premium), { wrapper }).result
}

describe("useRepeatedEvent", () => {
  it.each<[string, string | undefined, boolean | undefined, boolean]>([
    ["is a plain new event without one to repeat", undefined, true, false],
    ["opens an empty form without premium", "e1", false, false],
    ["waits until it is known whether they have premium", "e1", undefined, true],
  ])("%s", (_, eventId, isPremium, isPending) => {
    const result = renderRepeated(eventId, isPremium)

    expect(result.current).toMatchObject({ event: undefined, isPending, isError: false })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("does not wait for good when premium could not be found out, and asks for it again", () => {
    const result = renderRepeated("e1", undefined, true)

    expect(result.current).toMatchObject({ event: undefined, isPending: false, isError: true })
    result.current.retry()
    expect(retryPremium).toHaveBeenCalledOnce()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("lets a plain new event open even when premium could not be found out", () => {
    const result = renderRepeated(undefined, undefined, true)

    expect(result.current).toMatchObject({ event: undefined, isPending: false, isError: false })
  })

  it("says when the past event did not load", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }))
    const result = renderRepeated("e1", true)

    expect(result.current.isPending).toBe(true)
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.isPending).toBe(false)

    result.current.retry()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(retryPremium).not.toHaveBeenCalled()
  })
})
