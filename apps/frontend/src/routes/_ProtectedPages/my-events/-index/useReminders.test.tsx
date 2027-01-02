import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { aReminder } from "@/features/event/components/my-events/myEventsFixtures"

import { useReminders } from "./useReminders"

afterEach(() => vi.unstubAllGlobals())

describe("useReminders", () => {
  it("is silent on the first load, tells a failure, and that it tries again", async () => {
    let answer = (_response: Response): void => undefined
    const secondAnswer = new Promise<Response>((resolve) => {
      answer = resolve
    })
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response("{}", { status: 400 }))
        .mockReturnValueOnce(secondAnswer),
    )
    const { result } = renderHook(() => useReminders("u1"), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          {children}
        </QueryClientProvider>
      ),
    })
    expect(result.current).toMatchObject({ reminders: [], error: null, isRetrying: false })

    await waitFor(() => expect(result.current.error).not.toBeNull())

    act(() => result.current.onRetry())
    await waitFor(() => expect(result.current).toMatchObject({ error: null, isRetrying: true }))

    answer(Response.json({ items: [aReminder("FREED_SEAT")] }))
    await waitFor(() => expect(result.current.reminders).toHaveLength(1))
    expect(result.current.isRetrying).toBe(false)
  })
})
