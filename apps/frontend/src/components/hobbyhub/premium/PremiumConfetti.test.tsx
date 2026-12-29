import { act, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { PremiumConfetti } from "@/components/hobbyhub/premium/PremiumConfetti"
import type * as Confetti from "@/lib/confetti"
import { createConfetti } from "@/lib/confetti"

vi.mock("@/lib/confetti", async (importOriginal) => {
  const original = await importOriginal<typeof Confetti>()
  return { ...original, createConfetti: vi.fn(original.createConfetti) }
})

const realMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia")

/** Only the queries named here match. */
const setMedia = ({ isReduced, isDesktop }: { isReduced: boolean; isDesktop: boolean }) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("reduced-motion") ? isReduced : isDesktop,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

const canvas = () => document.querySelector("[data-slot=premium-confetti]")

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom draws nothing; the shots are what matters here.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    scale: vi.fn(),
    clearRect: vi.fn(),
  } as unknown as null)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.mocked(createConfetti).mockClear()
  if (realMatchMedia) Object.defineProperty(window, "matchMedia", realMatchMedia)
})

describe("PremiumConfetti", () => {
  it.each([
    ["with two cannons from the corners on a computer", true, 3],
    ["from the header alone on a phone", false, 1],
  ])("fires once the sheet has arrived, %s", (_, isDesktop, shots) => {
    setMedia({ isReduced: false, isDesktop })
    render(<PremiumConfetti />)

    expect(canvas()).toHaveAttribute("aria-hidden")
    expect(createConfetti).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(450))

    expect(createConfetti).toHaveBeenCalledOnce()
    expect(vi.mocked(createConfetti).mock.calls[0]?.[0]).toHaveLength(shots)
  })

  it("does not fire when the window closes before", () => {
    setMedia({ isReduced: false, isDesktop: true })
    const { unmount } = render(<PremiumConfetti />)
    unmount()
    vi.advanceTimersByTime(1000)

    expect(createConfetti).not.toHaveBeenCalled()
    expect(canvas()).toBeNull()
  })

  it("draws nothing under reduced motion", () => {
    setMedia({ isReduced: true, isDesktop: true })
    render(<PremiumConfetti />)
    act(() => void vi.advanceTimersByTime(1000))

    expect(canvas()).toBeNull()
    expect(createConfetti).not.toHaveBeenCalled()
  })
})
