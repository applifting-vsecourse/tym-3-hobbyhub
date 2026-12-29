import { useEffect, type RefObject } from "react"

import { useVisibleViewport } from "@/hooks/useVisibleViewport"

/**
 * What is visible above the open on-screen keyboard, or `null` without one.
 *
 * vaul's own keyboard handling (`repositionInputs`) adds the keyboard's
 * height on top of the panning iOS Safari already does, which pushes the
 * drawer off the screen and its buttons out of reach. The drawer sits on top
 * of what is visible instead, and never grows taller than that.
 */
export function useSheetKeyboard(isActive: boolean, bodyRef: RefObject<HTMLElement | null>) {
  const visible = useVisibleViewport(isActive)
  const keyboard = visible?.isKeyboardOpen ? visible : null

  // Once the keyboard has opened, keep the field being typed into in view.
  const keyboardHeight = keyboard?.height
  useEffect(() => {
    if (keyboardHeight === undefined) return
    const focused = document.activeElement
    if (focused instanceof HTMLElement && bodyRef.current?.contains(focused)) {
      focused.scrollIntoView({ block: "nearest" })
    }
  }, [keyboardHeight, bodyRef])

  return keyboard
}
