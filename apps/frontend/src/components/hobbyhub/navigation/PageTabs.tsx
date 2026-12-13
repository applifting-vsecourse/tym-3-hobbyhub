import type { ReactNode } from "react"

/** Tabs of a page kept in the URL, so a link or a redirect can open a given one. */
export function PageTabs({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap gap-2"
    >
      {children}
    </nav>
  )
}
