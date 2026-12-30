import { useId, type ReactNode } from "react"
import { Timer } from "lucide-react"

import { cn } from "@/lib/utils"

type HeadStartBandProps = {
  title: string
  /** How long the head start still lasts, big: "12 min". */
  figure: string
  /** What the figure counts to: "než dáme vědět ostatním". */
  text: string
  /** The way to the seat. */
  action: ReactNode
  className?: string
}

/**
 * Pás s náskokem: a seat freed up on a full event and the person, with
 * HobbyHub Premium, knows before the others. The gold outline of
 * `PremiumCareBand` with a timer, since time is what they have; under the time
 * and the place of the event, the first thing on the page to act on.
 */
export function HeadStartBand({ title, figure, text, action, className }: HeadStartBandProps) {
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
        <Timer className="size-7" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3 p-4 md:px-6">
        <h2
          id={headingId}
          className="typo-title text-foreground"
        >
          {title}
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="typo-numeral text-foreground">{figure}</span>{" "}
          <span className="typo-body text-muted-foreground">{text}</span>
        </p>
        {action}
      </div>
    </section>
  )
}
