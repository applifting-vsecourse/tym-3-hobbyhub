import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

type DayTileProps = {
  /** The day in full, e.g. "Čtvrtek", and short for a phone, "Čt". */
  label: string
  shortLabel: string
  dayOfMonth: number
  /** How many events there are, or the invitation to start one. */
  note: string
  /** The whole tile in words, e.g. "Čtvrtek 17. prosince, 3 akce". */
  name: string
  /** Nobody has an event that day: a dashed, empty place. */
  isEmpty: boolean
  isSelected: boolean
  onSelect: () => void
}

/** One day of the landing page's week, a button that picks it. */
export function DayTile({
  label,
  shortLabel,
  dayOfMonth,
  note,
  name,
  isEmpty,
  isSelected,
  onSelect,
}: DayTileProps) {
  const ref = useRef<HTMLButtonElement>(null)

  // On a phone the days are a strip and the picked one may lie past its edge.
  // Moves only the strip: `scrollIntoView` would take the whole page along.
  useEffect(() => {
    const tile = ref.current
    const strip = tile?.parentElement
    if (!isSelected || !tile || !strip) return
    const isHidden =
      tile.offsetLeft < strip.scrollLeft ||
      tile.offsetLeft + tile.offsetWidth > strip.scrollLeft + strip.clientWidth
    if (isHidden) strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.offsetWidth) / 2
  }, [isSelected])

  return (
    <button
      ref={ref}
      type="button"
      aria-label={name}
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        "flex w-21 shrink-0 cursor-pointer flex-col gap-1.5 rounded-lg border p-3.5 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring md:w-auto md:shrink md:gap-2 md:rounded-tile md:p-3 lg:p-5",
        isSelected
          ? "border-primary bg-primary text-primary-foreground"
          : "text-foreground hover:border-primary",
        !isSelected && (isEmpty ? "border-dashed border-input" : "border-hairline"),
      )}
    >
      <span
        className={cn(
          "truncate typo-small leading-tight md:typo-note",
          isSelected ? "font-semibold" : "text-muted-foreground",
        )}
      >
        <span className="lg:hidden">{shortLabel}</span>
        <span className="max-lg:hidden">{label}</span>
      </span>
      <span className="typo-day">{dayOfMonth}</span>
      <span
        className={cn(
          "truncate typo-small leading-tight md:typo-note",
          isSelected ? "font-semibold" : isEmpty ? "text-highlight" : "text-muted-foreground",
        )}
      >
        {note}
      </span>
    </button>
  )
}
