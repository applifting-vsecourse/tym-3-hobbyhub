import { useId, type ReactNode } from "react"
import { Clock } from "lucide-react"

import { SignalSeats } from "@/components/hobbyhub/cards/NextEventCard/SignalSeats"
import { PrivateMark } from "@/components/hobbyhub/cards/PrivateMark"
import { PromotedMark } from "@/components/hobbyhub/premium/PromotedMark"
import type { Capacity, SeatsPhase } from "@/components/hobbyhub/seats/capacity"

type NextEventCardProps = Capacity & {
  /** How long until it starts, or that it runs: "Začíná za 3 hodiny". */
  countdown: string
  /** The main thing on it: "Dnes 18:00", or "Do 19:30" once it runs. */
  when: string
  title: string
  /** Marked after the title, as in every list. */
  isPromoted?: boolean
  /** The same for a private event, which only its host is told. */
  isPrivate?: boolean
  /** The place, and until when it lasts. */
  place: string
  /** The seats in words. */
  summary: string
  phase?: SeatsPhase
  /** A mark of the viewer's side, e.g. that they organize it. */
  badge?: ReactNode
  /** `NextEventButton`s, the main one first. */
  children: ReactNode
}

/**
 * Nejbližší akce: the event the person is off to next, on the dark signal
 * surface, like `Hero`. At most one on a screen, and never beside a `Hero`.
 */
export function NextEventCard({
  countdown,
  when,
  title,
  isPromoted = false,
  isPrivate = false,
  place,
  summary,
  phase,
  badge,
  children,
  ...capacity
}: NextEventCardProps) {
  const titleId = useId()

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-xl bg-signal p-5 text-signal-foreground md:gap-5 md:px-8.5 md:py-7.5"
    >
      <div className="flex min-h-5.5 flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 typo-label text-signal-soft">
          <Clock
            aria-hidden
            className="size-4.5"
          />
          {countdown}
        </p>
        {badge}
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-10">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="typo-display">{when}</p>
          <h2
            id={titleId}
            // The marks grow with the title, or they would hang under its letters.
            className="typo-h2 break-words [&_svg]:size-5.5"
          >
            {title}
            {isPrivate ? <PrivateMark surface="dark" /> : null}
            {isPromoted ? <PromotedMark surface="dark" /> : null}
          </h2>
          <p className="typo-body text-signal-soft">{place}</p>
        </div>
        <div className="flex flex-col gap-2.5 md:max-w-1/2 md:shrink-0">
          <SignalSeats
            phase={phase}
            {...capacity}
          />
          <p className="typo-small text-signal-soft">{summary}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2.5">{children}</div>
    </section>
  )
}
