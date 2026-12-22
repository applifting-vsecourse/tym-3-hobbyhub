import { cn } from "@/lib/utils"

// "5:00 PM" is too wide for where a card shows its time: the clock stays big,
// the part of the day ("PM", "dop.") goes small under it. A 24-hour time has none.
const DAY_PERIOD = /^(\d{1,2}[:.]\d{2})\s*(\S.*)$/u

type ClockTimeProps = {
  time: string
  /** The type style of the clock. */
  className: string
}

/** The start time of a card, on one line whatever the language. */
export function ClockTime({ time, className }: ClockTimeProps) {
  const [, clock, period] = DAY_PERIOD.exec(time) ?? []
  return clock && period ? (
    <span className="inline-flex flex-col">
      <span className={cn("whitespace-nowrap", className)}>{clock}</span>
      <span className="typo-caption">{period}</span>
    </span>
  ) : (
    <span className={cn("whitespace-nowrap", className)}>{time}</span>
  )
}
