import { useEffect } from "react"
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { SEARCH_DEBOUNCE_MS, useSearchText } from "@/hooks/useSearchText"

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("useSearchText", () => {
  it("sends the text after a pause, trimmed, and only once", () => {
    const onCommit = vi.fn()
    const { result } = renderHook(() => useSearchText("", onCommit))

    act(() => result.current[1]("flo"))
    act(() => result.current[1]("florbal "))
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1)
    })
    expect(onCommit).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(onCommit).toHaveBeenCalledExactlyOnceWith("florbal")
    expect(result.current[0]).toBe("florbal ")
  })

  it("shows a text the address got on its own (back button, a link)", () => {
    const { result, rerender } = renderHook(({ committed }) => useSearchText(committed, vi.fn()), {
      initialProps: { committed: "tenis" },
    })

    rerender({ committed: "golf" })

    expect(result.current[0]).toBe("golf")
  })

  it("shows the address text in the same render, not one render later", () => {
    const renders: [string, string][] = []
    const { rerender } = renderHook(
      ({ committed }) => {
        const [text] = useSearchText(committed, vi.fn())
        // Only what reached the screen: a render React throws away and
        // repeats does not count.
        useEffect(() => {
          renders.push([committed, text])
        })
        return text
      },
      { initialProps: { committed: "tenis" } },
    )

    rerender({ committed: "golf" })

    // No render pairs the new address with the old text.
    expect(renders.filter(([committed]) => committed === "golf")).not.toContainEqual([
      "golf",
      "tenis",
    ])
  })

  it("does not send what the address already holds", () => {
    const onCommit = vi.fn()
    const { result } = renderHook(() => useSearchText("tenis", onCommit))

    act(() => result.current[1](" tenis"))
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    })

    expect(onCommit).not.toHaveBeenCalled()
  })
})
