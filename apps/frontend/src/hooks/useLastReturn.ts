import { useEffect, useState } from "react"

/**
 * When the user last came back to this tab, in milliseconds; 0 if they never
 * left and null while the tab is hidden. An answer older than this may have been
 * overtaken by what they did elsewhere.
 */
export function useLastReturn(): number | null {
  const [lastReturn, setLastReturn] = useState<number | null>(0)

  useEffect(() => {
    // Set already on leaving, so the first frame after coming back is right.
    const onChange = () => setLastReturn(document.visibilityState === "hidden" ? null : Date.now())
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  }, [])

  return lastReturn
}
