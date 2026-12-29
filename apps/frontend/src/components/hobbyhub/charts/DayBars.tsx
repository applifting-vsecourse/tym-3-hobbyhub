import { cn } from "@/lib/utils"

export type DayBar = {
  /** Distinct per bar, e.g. the day itself. */
  key: string
  value: number
  /** The value above the bar, in the reader's number format. */
  figure: string
  /** Under the bar, short: "17." */
  label: string
  /** The bar in words, for a screen reader: "17. prosince: 9 zobrazení". */
  description: string
}

type DayBarsProps = {
  bars: DayBar[]
  /** What the bars count. */
  label: string
  className?: string
}

/**
 * Sloupce po dnech: one number for each of a few days in a row, up to about
 * fourteen so they fit a phone. Every bar has its value above it and its day
 * under it, so there is no axis and nothing hides in a tooltip. One colour: the
 * bars are the same thing on different days.
 */
export function DayBars({ bars, label, className }: DayBarsProps) {
  const highest = Math.max(1, ...bars.map(({ value }) => value))

  return (
    <ol
      aria-label={label}
      className={cn("flex items-end gap-0.5 sm:gap-1", className)}
    >
      {bars.map(({ key, value, figure, label: day, description }) => (
        <li
          key={key}
          className="relative flex min-w-0 flex-1 flex-col items-center"
        >
          <span className="sr-only">{description}</span>
          <span
            aria-hidden
            className={cn(
              "typo-caption tabular-nums",
              value === 0 ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {figure}
          </span>
          <span
            aria-hidden
            className="mt-1 flex h-24 w-full items-end justify-center border-b border-border"
          >
            <span
              className="w-full max-w-6 rounded-t-sm bg-primary"
              style={{ height: `${(value / highest) * 100}%` }}
            />
          </span>
          <span
            aria-hidden
            className="mt-1 typo-caption text-muted-foreground tabular-nums"
          >
            {day}
          </span>
        </li>
      ))}
    </ol>
  )
}
