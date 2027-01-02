import type { ReactNode } from "react"

/**
 * The actions of an onboarding screen. On a phone they stay at the bottom of
 * the screen for a short page as for a long one, and the content scrolls under
 * them; on a computer they end the column.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="mt-auto flex flex-col items-center gap-2 pt-3 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:border-t max-md:border-border max-md:bg-background max-md:px-4 max-md:pb-above-bottom-nav md:pt-6 md:pb-12">
      {children}
    </div>
  )
}
