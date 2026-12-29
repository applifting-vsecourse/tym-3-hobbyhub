import { StrictMode } from "react"
import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { countEventView } from "@/features/event-statistics/api/eventStatisticsRequests"
import { useCountEventView } from "@/features/event-statistics/hooks/useCountEventView"

vi.mock("@/features/event-statistics/api/eventStatisticsRequests", () => ({
  countEventView: vi.fn(() => Promise.resolve()),
}))

beforeEach(() => vi.mocked(countEventView).mockClear())

describe("useCountEventView", () => {
  it("counts one open, only once the detail is on the screen", () => {
    const { rerender } = renderHook((props) => useCountEventView(props), {
      initialProps: { eventId: "e1", invite: "secret", isShown: false },
      wrapper: StrictMode,
    })
    expect(countEventView).not.toHaveBeenCalled()

    rerender({ eventId: "e1", invite: "secret", isShown: true })
    rerender({ eventId: "e1", invite: "secret", isShown: false })
    rerender({ eventId: "e1", invite: "secret", isShown: true })

    expect(countEventView).toHaveBeenCalledExactlyOnceWith("e1", "secret")
  })

  it("counts another event opened from the same page", () => {
    const { rerender } = renderHook((props) => useCountEventView(props), {
      initialProps: { eventId: "e1", isShown: true },
    })
    rerender({ eventId: "e2", isShown: true })

    expect(vi.mocked(countEventView).mock.calls.map(([id]) => id)).toEqual(["e1", "e2"])
  })

  it("stays quiet when it fails", async () => {
    vi.mocked(countEventView).mockRejectedValueOnce(new Error("offline"))

    renderHook(() => useCountEventView({ eventId: "e1", isShown: true }))
    await Promise.resolve()

    expect(countEventView).toHaveBeenCalledOnce()
  })
})
