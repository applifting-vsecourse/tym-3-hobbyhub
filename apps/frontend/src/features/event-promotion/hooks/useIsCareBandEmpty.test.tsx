import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"

import { eventPromotionKeys } from "@/features/event-promotion/api/eventPromotionKeys"
import { useIsCareBandEmpty } from "@/features/event-promotion/hooks/useIsCareBandEmpty"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get } }))

const PROMOTED = {
  promotedAt: "2030-01-10T12:00:00.000Z",
  recipients: { size: "COUNTED", count: 14 },
  violations: ["ALREADY_PROMOTED"],
  limit: 3,
  remaining: 0,
  periodEndsAt: "2030-02-01T12:00:00.000Z",
  paid: {
    price: { amount: 2900, currency: "CZK" },
    limit: 3,
    remaining: 2,
    violations: ["ALREADY_PROMOTED"],
  },
}
const answers = (state: object) => ({ json: () => Promise.resolve(state) })
const fails = (error: Error) => ({ json: () => Promise.reject(error) })

const renderCare = ({ isPromoted = true, isTopped = false, isBandShown = true } = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(
    () =>
      useIsCareBandEmpty({
        event: { id: "e1", isPromoted, isTopped },
        userId: "u1",
        isBandShown,
      }),
    { wrapper },
  )
  return { result, queryClient }
}

describe("useIsCareBandEmpty", () => {
  beforeEach(() => vi.clearAllMocks())

  it("gives the badge back once premium ends with the event open", async () => {
    get.mockReturnValue(answers(PROMOTED))
    const { result, queryClient } = renderCare()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(result.current).toBe(false)

    // As the sheet of "Zviditelnit akci" asks again.
    get.mockReturnValue(fails(apiRefusal(["PREMIUM_REQUIRED"], { status: 403 })))
    await queryClient.invalidateQueries({ queryKey: eventPromotionKeys.all() })

    await waitFor(() => expect(result.current).toBe(true))
  })

  it("gives the badge back when the promotion does not load", async () => {
    get.mockReturnValue(fails(new Error("500")))
    const { result } = renderCare()

    expect(result.current).toBe(false)
    await waitFor(() => expect(result.current).toBe(true))
  })

  it.each([
    ["a topped event, which the band tells of anyway", { isTopped: true }],
    ["an event that was not promoted", { isPromoted: false }],
    ["someone who does not see the band", { isBandShown: false }],
  ])("asks for nothing for %s", (_name, options) => {
    const { result } = renderCare(options)

    expect(result.current).toBe(false)
    expect(get).not.toHaveBeenCalled()
  })
})
