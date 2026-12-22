import type { ReactNode } from "react"

type WeekLayoutProps = {
  /** Names the group of days. */
  label: string
  /** The `DayTile`s: a strip on a phone, a row across the page otherwise. */
  days: ReactNode
  program: ReactNode
  /** Beside the program where both fit, else under it. */
  invitation: ReactNode
}

/** The landing page's week: the days, and under them the program of the picked one. */
export function WeekLayout({ label, days, program, invitation }: WeekLayoutProps) {
  return (
    <>
      <div
        role="group"
        aria-label={label}
        className="relative -my-1 scrollbar-none flex gap-2.5 overflow-x-auto py-1 max-md:bleed-page md:my-0 md:grid md:grid-cols-7 md:gap-3 md:overflow-visible md:py-0"
      >
        {days}
      </div>
      <div className="flex flex-col gap-4 pt-4 md:flex-row md:flex-wrap md:gap-16 md:pt-18">
        {program}
        {invitation}
      </div>
    </>
  )
}
