import { Timer } from "lucide-react"

type Moment = {
  /** "18:30" */
  time: string
  /** What happens then: "Místo se uvolnilo a dali jsme vám vědět". */
  text: string
}

type HeadStartAxisProps = {
  /** When someone with premium hears about the seat. */
  start: Moment
  /** When the others do. */
  end: Moment
  /** The time between them, in the gold: "15 minut náskok". */
  lead: string
}

/**
 * Osa náskoku — explains the head start as a stretch of time: gold from the
 * moment a member hears about a free seat to the moment the others do.
 */
export function HeadStartAxis({ start, end, lead }: HeadStartAxisProps) {
  return (
    <div className="grid w-full max-w-xl grid-cols-[3fr_2fr] gap-y-3 text-foreground">
      {[start, end].map(({ time, text }) => (
        <div
          key={time}
          className="flex flex-col gap-1 pr-3"
        >
          <p className="typo-numeral">{time}</p>
          <p className="typo-body">{text}</p>
        </div>
      ))}
      <p className="flex h-11 items-center gap-2 rounded-l-md bg-premium-surface px-3 typo-label text-premium-surface-foreground">
        <Timer
          aria-hidden
          className="size-5 shrink-0"
        />
        {lead}
      </p>
      <span
        aria-hidden
        className="h-11 rounded-r-md bg-input/45"
      />
    </div>
  )
}
