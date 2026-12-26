import type { ReactNode } from "react"

type LandingLayoutProps = {
  /** The photo over the whole width. */
  hero: ReactNode
  /** What the hero's button jumps to, right under it. */
  week: { id: string; label: string; content: ReactNode }
  /** The sections after it. */
  children: ReactNode
}

/** The landing page from the hero down: its widths and the distances between its sections. */
export function LandingLayout({ hero, week, children }: LandingLayoutProps) {
  return (
    // The page's gutter on a phone is 20 px, a little over the app's.
    <div className="max-md:[--page-gutter:1.25rem]">
      {hero}
      <section
        id={week.id}
        aria-label={week.label}
        className="mx-auto w-full max-w-page px-page pt-5 pb-12 md:pt-14 md:pb-24"
      >
        {week.content}
      </section>
      <div className="mx-auto flex w-full max-w-page flex-col gap-14 px-page pt-2 pb-14 md:gap-24 md:pt-0 md:pb-24">
        {children}
      </div>
    </div>
  )
}
