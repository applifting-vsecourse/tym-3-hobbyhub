import { useEffect, useRef, useState } from "react"

// Typing waits this long before it filters, so a word is not searched letter by letter.
export const SEARCH_DEBOUNCE_MS = 300

/**
 * The text of a search field whose value lives in the address. The field is
 * what the user typed; the address follows after a pause (`onCommit`). The
 * last text sent is remembered, so the address catching up never overwrites
 * what was typed in the meantime, while a change of the address on its own
 * (back button, a link, clearing the filters) shows in the field.
 */
export function useSearchText(
  committed: string,
  onCommit: (text: string) => void,
): [string, (text: string) => void] {
  const [text, setText] = useState(committed)
  // The last text sent, and the address as of the previous render: state, so
  // the field can follow the address while rendering, in the same pass, rather
  // than from an effect one render later (which showed the old text for a frame).
  const [lastSent, setLastSent] = useState(committed)
  const [previousCommitted, setPreviousCommitted] = useState(committed)
  if (committed !== previousCommitted) {
    setPreviousCommitted(committed)
    if (committed !== lastSent) {
      setLastSent(committed)
      setText(committed)
    }
  }
  // The latest callback, so a new one each render does not restart the pause.
  const onCommitRef = useRef(onCommit)
  useEffect(() => {
    onCommitRef.current = onCommit
  })

  useEffect(() => {
    const next = text.trim()
    if (next === committed) return
    const timer = setTimeout(() => {
      setLastSent(next)
      onCommitRef.current(next)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [text, committed])

  return [text, setText]
}
