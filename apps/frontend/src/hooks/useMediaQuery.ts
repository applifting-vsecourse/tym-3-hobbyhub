import { useCallback, useSyncExternalStore } from "react"

/** Tailwind's `md` breakpoint: below it the app uses its phone layout. */
export const DESKTOP_QUERY = "(min-width: 48rem)"

/** Tailwind's `lg` breakpoint: from here a reading page has room for a side panel. */
export const WIDE_QUERY = "(min-width: 64rem)"

/**
 * A mouse or trackpad, the closest a page gets to asking for a physical
 * keyboard: true in a narrow window on a computer, false on a phone.
 */
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)"

/** Subscribes to a CSS media query and re-renders when it starts or stops matching. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", onChange)
      return () => media.removeEventListener("change", onChange)
    },
    [query],
  )

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}
