import type { RefObject } from "react"

/**
 * The `onCloseAutoFocus` of a sheet that no `trigger` opened: Radix would leave
 * the focus on the page. Without a target it changes nothing.
 */
export function useReturnFocus(target?: RefObject<HTMLElement | null>) {
  return (event: Event) => {
    if (!target?.current) return
    event.preventDefault()
    target.current.focus()
  }
}
