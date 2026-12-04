import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { useVisibleViewport } from "@/hooks/useVisibleViewport"

// jsdom has no visual viewport: a stand-in the tests resize and pan like iOS Safari.
class FakeVisualViewport extends EventTarget {
  height = 700
  offsetTop = 0

  set(height: number, offsetTop: number) {
    this.height = height
    this.offsetTop = offsetTop
    this.dispatchEvent(new Event("resize"))
  }
}

let viewport: FakeVisualViewport

beforeEach(() => {
  viewport = new FakeVisualViewport()
  Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true })
  Object.defineProperty(window, "innerHeight", { value: 700, configurable: true })
})

afterEach(() => {
  Object.defineProperty(window, "visualViewport", { value: undefined, configurable: true })
})

describe("useVisibleViewport", () => {
  it("sees the whole page while there is no keyboard", () => {
    const { result } = renderHook(() => useVisibleViewport(true))
    expect(result.current).toEqual({ bottomInset: 0, height: 700, isKeyboardOpen: false })
  })

  it("follows the keyboard opening and the page panning under it", () => {
    const { result } = renderHook(() => useVisibleViewport(true))

    act(() => viewport.set(360, 0))
    expect(result.current).toEqual({ bottomInset: 340, height: 360, isKeyboardOpen: true })

    // Safari scrolls the focused field into view: what is visible moves down.
    act(() => viewport.set(360, 335))
    expect(result.current).toEqual({ bottomInset: 5, height: 360, isKeyboardOpen: true })

    act(() => viewport.set(700, 0))
    expect(result.current?.isKeyboardOpen).toBe(false)
  })

  it("does not take a browser bar folding in for the keyboard", () => {
    const { result } = renderHook(() => useVisibleViewport(true))
    act(() => viewport.set(650, 0))
    expect(result.current?.isKeyboardOpen).toBe(false)
  })

  it("is null while inactive", () => {
    const { result } = renderHook(() => useVisibleViewport(false))
    expect(result.current).toBeNull()
  })
})
