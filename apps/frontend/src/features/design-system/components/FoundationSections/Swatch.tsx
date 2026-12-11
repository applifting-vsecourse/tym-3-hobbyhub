import { useEffect, useRef, useState } from "react"

export function Swatch({ token }: { token: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState("")

  // Read the resolved value from the panel so the page can never drift from
  // global.css, and shows the dark values inside the dark panel.
  useEffect(() => {
    if (ref.current) {
      setValue(getComputedStyle(ref.current).getPropertyValue(`--${token}`).trim())
    }
  }, [token])

  return (
    <div className="flex w-28 flex-col gap-1">
      <div
        ref={ref}
        className="h-11 rounded-md border border-border"
        style={{ background: `var(--${token})` }}
      />
      <p className="typo-caption text-foreground">{token}</p>
      <p className="typo-caption text-muted-foreground">{value}</p>
    </div>
  )
}
