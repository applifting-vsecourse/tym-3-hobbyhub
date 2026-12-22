import { StrictMode } from "react"
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useFlippingText } from "@/components/hobbyhub/landing/useFlippingText"
import { useMediaQuery } from "@/hooks/useMediaQuery"

vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn() }))

type Props = { target: string; intro: string[] | null }

const INTRO = ["v pátek?", "dnes?"]
const render = (initialProps: Props) =>
  renderHook((props: Props) => useFlippingText(props), { initialProps, wrapper: StrictMode })
const pass = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

describe("useFlippingText", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(useMediaQuery).mockReturnValue(false)
  })
  afterEach(() => vi.useRealTimers())

  it("runs through the intro and settles on the target", () => {
    const { result } = render({ target: "ve čtvrtek?", intro: INTRO })
    expect(result.current).toEqual({ text: "ve čtvrtek?", phase: "idle" })

    pass(900)
    expect(result.current).toEqual({ text: "ve čtvrtek?", phase: "out" })
    pass(240)
    expect(result.current).toEqual({ text: "v pátek?", phase: "in" })
    pass(360)
    expect(result.current.phase).toBe("idle")
    pass(1140)
    expect(result.current.text).toBe("dnes?")
    pass(1500)
    expect(result.current).toEqual({ text: "ve čtvrtek?", phase: "in" })
  })

  it("waits with the intro until the day is known", () => {
    const { result, rerender } = render({ target: "dnes?", intro: null })
    pass(5000)
    expect(result.current).toEqual({ text: "dnes?", phase: "idle" })

    rerender({ target: "ve čtvrtek?", intro: INTRO })
    pass(1140)
    expect(result.current.text).toBe("v pátek?")
  })

  it("drops the intro when the visitor picks a day, and flips straight to it", () => {
    const { result, rerender } = render({ target: "ve čtvrtek?", intro: INTRO })
    pass(1140)
    rerender({ target: "v sobotu?", intro: INTRO })
    pass(240)
    expect(result.current.text).toBe("v sobotu?")
    pass(10_000)
    expect(result.current).toEqual({ text: "v sobotu?", phase: "idle" })
  })

  it("only changes the text for someone who asked for less motion", () => {
    vi.mocked(useMediaQuery).mockReturnValue(true)
    const { result, rerender } = render({ target: "ve čtvrtek?", intro: INTRO })
    pass(5000)
    expect(result.current).toEqual({ text: "ve čtvrtek?", phase: "idle" })

    rerender({ target: "dnes?", intro: INTRO })
    expect(result.current).toEqual({ text: "dnes?", phase: "idle" })
  })
})
