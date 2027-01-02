import { useTranslation } from "react-i18next"

import {
  capacityLabel,
  seatStates,
  type Capacity,
  type SeatsPhase,
} from "@/components/hobbyhub/seats/capacity"
import type { SeatState } from "@/components/hobbyhub/seats/Seat"
import { cn } from "@/lib/utils"

// `Seat` in the colours of the signal surface.
const STATES: Record<SeatState, string> = {
  taken: "bg-signal-accent",
  missing: "border-2 border-dashed border-signal-foreground",
  free: "border-2 border-signal-soft/60",
}

/** What a line holds, and how many lines there are at most. */
const MAX_COLUMNS = 10
const MAX_VISIBLE = 3 * MAX_COLUMNS

/**
 * The seats of `NextEventCard`. Up to ten in one line, up to twenty in two even
 * ones, like `SeatMeter`; a line shrinks with a small phone.
 */
export function SignalSeats({ phase, ...capacity }: Capacity & { phase?: SeatsPhase }) {
  const { t } = useTranslation()
  const states = seatStates(capacity)
  const isCut = states.length > MAX_VISIBLE
  const seats = isCut ? states.slice(0, MAX_VISIBLE - 2) : states
  const columns =
    states.length <= MAX_COLUMNS
      ? states.length
      : Math.min(MAX_COLUMNS, Math.ceil(states.length / 2))

  return (
    <div
      role="img"
      aria-label={capacityLabel(t, capacity, phase)}
      className="grid items-center gap-1.5"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1.375rem))` }}
    >
      {seats.map((state, index) => (
        <span
          // Seats have no identity beyond their position.
          key={index}
          className={cn("aspect-square rounded-full", STATES[state])}
        />
      ))}
      {isCut ? (
        <span
          aria-hidden
          className="col-span-2 typo-label whitespace-nowrap"
        >
          +{states.length - seats.length}
        </span>
      ) : null}
    </div>
  )
}
