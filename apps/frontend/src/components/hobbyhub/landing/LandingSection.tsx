import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type LandingSectionProps = {
  /** Names the section by its heading; has to be the only one on the page. */
  headingId: string
  title: string
  text?: string
  children: ReactNode
}

/** A section of the landing page under its heading. */
export function LandingSection({ headingId, title, text, children }: LandingSectionProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex flex-col", text ? "gap-6" : "gap-5")}
    >
      <div className="flex flex-col gap-1.5">
        <h2
          id={headingId}
          className="typo-section"
        >
          {title}
        </h2>
        {text ? <p className="typo-body leading-tight text-muted-foreground">{text}</p> : null}
      </div>
      {children}
    </section>
  )
}
