import { useId } from "react"
import { Crown } from "lucide-react"

import { cn } from "@/lib/utils"

export type PremiumCareFact = {
  /** A number that matters, big: "14". Only a number: a word this big shouts. */
  figure?: string
  /** What it counts, "lidí z okolí dostalo pozvánku", or the whole fact in words. */
  text: string
  /** When or until when, in the quiet second line. */
  detail?: string
}

type PremiumCareBandProps = {
  title: string
  /** Who sees it: the band is the organizer's own, never anyone else's. */
  note: string
  facts: PremiumCareFact[]
  className?: string
}

/**
 * Pás péče: what HobbyHub Premium did for the organizer's own event,
 * under its time and place: whom the promotion reached, how long the event is
 * first in the lists. The gold outline and the crown field of `PremiumButton`,
 * so premium looks the same wherever it is; the facts themselves stay in the
 * page's colours. Shown to the main organizer only (visibility matrix).
 */
export function PremiumCareBand({ title, note, facts, className }: PremiumCareBandProps) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex rounded-lg border-2 border-premium bg-card text-card-foreground",
        className,
      )}
    >
      <div
        aria-hidden
        // Over the outline, not inside it, or the page shows through between the two.
        className="-my-0.5 -ml-0.5 flex w-16.5 shrink-0 items-center justify-center rounded-l-lg bg-premium text-premium-foreground md:w-20.5"
      >
        <Crown className="size-7 fill-current" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 md:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2
            id={headingId}
            className="typo-title text-foreground"
          >
            {title}
          </h2>
          <p className="typo-small text-muted-foreground">{note}</p>
        </div>
        <ul className="grid gap-3 sm:auto-cols-fr sm:grid-flow-col sm:gap-0 sm:divide-x sm:divide-border">
          {facts.map(({ figure, text, detail }) => (
            <li
              key={text}
              className="flex items-center gap-3 sm:px-4 sm:first:pl-0 sm:last:pr-0"
            >
              {figure ? <span className="typo-numeral text-foreground">{figure}</span> : null}
              <span className="flex flex-col">
                <span className="typo-body text-foreground">{text}</span>
                {detail ? <span className="typo-small text-muted-foreground">{detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
