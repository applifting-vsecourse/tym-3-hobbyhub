import { useLayoutEffect, type RefObject } from "react"

/**
 * Publishes the height of an action bar that floats at the bottom of the
 * window (fixed, or sticky to the bottom) as --action-bar-height, so other
 * floating things (the messages button) stay above it. A bar that sits in
 * the flow at this width counts as 0. On <html>, because they float outside
 * the page.
 */
export function useActionBarHeight(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const bar = ref.current
    if (!bar) return
    const root = document.documentElement
    const publish = () => {
      const { position } = window.getComputedStyle(bar)
      const isFloating = position === "fixed" || position === "sticky"
      root.style.setProperty("--action-bar-height", `${isFloating ? bar.offsetHeight : 0}px`)
    }
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(bar)
    window.addEventListener("resize", publish)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", publish)
      root.style.removeProperty("--action-bar-height")
    }
  }, [ref])
}
