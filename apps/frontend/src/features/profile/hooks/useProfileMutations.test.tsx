import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { suggestedEventsRootKey } from "@/lib/onboarding-keys"

import { useRemoveLocation } from "@/features/profile/hooks/useProfileMutations"

vi.mock("@/features/profile/api/profileRequests", () => ({
  removeLocation: () => Promise.resolve({ address: null }),
}))

describe("useProfileMutations", () => {
  it("throws away the events the onboarding picked by the previous answers", async () => {
    const client = new QueryClient()
    const key = [...suggestedEventsRootKey, "me"]
    client.setQueryData(key, { isOwnActivities: true, events: [] })
    const { result } = renderHook(() => useRemoveLocation(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })

    await act(() => result.current.mutateAsync())

    expect(client.getQueryData(key)).toBeUndefined()
  })
})
