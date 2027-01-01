import { useEffect } from "react"
import { useLocation } from "@tanstack/react-router"

/**
 * Brings the element named in the address (`#blocked`) into view once the page
 * has its data. The router does it as the page opens, when what loads above the
 * element still pushes it away.
 */
export function useScrollToHash(isReady: boolean) {
  const hash = useLocation({ select: (location) => location.hash })

  useEffect(() => {
    if (isReady && hash) document.getElementById(hash)?.scrollIntoView()
  }, [isReady, hash])
}
