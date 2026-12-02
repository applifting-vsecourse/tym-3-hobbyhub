import { useEffect, useState } from "react"

/**
 * How much less than the layout viewport the person sees before we call it the
 * on-screen keyboard rather than a browser bar folding in or out.
 */
const KEYBOARD_MIN_HEIGHT_PX = 120

/** The part of the layout viewport the person actually sees, in CSS pixels. */
export type VisibleViewport = {
  /** How far above the layout viewport's bottom the visible part ends. */
  bottomInset: number
  /** Height of what is visible. */
  height: number
  isKeyboardOpen: boolean
}

function measure(viewport: VisualViewport): VisibleViewport {
  return {
    bottomInset: Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height),
    height: viewport.height,
    isKeyboardOpen: window.innerHeight - viewport.height > KEYBOARD_MIN_HEIGHT_PX,
  }
}

const isSame = (a: VisibleViewport | null, b: VisibleViewport) =>
  a?.bottomInset === b.bottomInset &&
  a.height === b.height &&
  a.isKeyboardOpen === b.isKeyboardOpen

/**
 * Follows `window.visualViewport` while `isActive`. When the on-screen keyboard
 * opens, iOS Safari leaves fixed elements where they were and only shrinks and
 * pans what is visible, so a bottom sheet ends up under the keyboard. Null when
 * inactive or where the browser has no visual viewport.
 */
export function useVisibleViewport(isActive: boolean): VisibleViewport | null {
  const [visible, setVisible] = useState<VisibleViewport | null>(null)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!isActive || !viewport) return

    // Same numbers, same object: scrolling the page must not re-render the sheet.
    const update = () => {
      const next = measure(viewport)
      setVisible((previous) => (isSame(previous, next) ? previous : next))
    }
    update()
    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    return () => {
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
    }
  }, [isActive])

  return isActive ? visible : null
}
