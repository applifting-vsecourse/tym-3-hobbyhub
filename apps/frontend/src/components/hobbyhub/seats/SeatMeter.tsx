import { useTranslation } from "react-i18next"

import {
  capacityLabel,
  seatStates,
  type Capacity,
  type SeatsPhase,
} from "@/components/hobbyhub/seats/capacity"
import { Seat } from "@/components/hobbyhub/seats/Seat"
import { cn } from "@/lib/utils"

type SeatMeterProps = Capacity & {
  phase?: SeatsPhase
  size?: "md" | "sm"
  className?: string
}

/** Seats in one line before they break into two. */
const LINE = 10
/** In a row of a list three lines are the most; an event may have hundreds of seats. */
const MAX_IN_ROW = 3 * LINE
/** The cells of the last line that say how many more there are. */
const REST_CELLS = 3

/**
 * Ukazatel míst — capacity drawn as seats at a table instead of a percentage.
 * Long rows break into two even rows, the way the Figma variants do. In a row of
 * a list (`sm`) no line is longer than ten: the seats have a column of a fixed
 * width there, and a phone has no room for more. What does not fit is a "+N";
 * the accessible name still counts everyone.
 */
export function SeatMeter({ size = "md", phase, className, ...capacity }: SeatMeterProps) {
  const { t } = useTranslation()
  const states = seatStates(capacity)
  const isInRow = size === "sm"
  // Up to ten seats in one line, in both sizes: a row under an event's title
  // has the width, and one line is easier to count than two.
  const evenLines = states.length <= LINE ? states.length : Math.ceil(states.length / 2)
  const columns = isInRow ? Math.min(evenLines, LINE) : evenLines
  const isCut = isInRow && states.length > MAX_IN_ROW
  const seats = isCut ? states.slice(0, MAX_IN_ROW - REST_CELLS) : states

  return (
    <div
      role="img"
      aria-label={capacityLabel(t, capacity, phase)}
      className={cn("grid w-fit", size === "md" ? "gap-1.5" : "gap-1", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, max-content)` }}
    >
      {seats.map((state, index) => (
        <Seat
          // Seats have no identity beyond their position.
          key={index}
          state={state}
          size={size}
        />
      ))}
      {isCut ? (
        <span
          aria-hidden
          className="col-span-3 flex h-2.5 items-center typo-caption text-muted-foreground"
        >
          +{states.length - seats.length}
        </span>
      ) : null}
    </div>
  )
}
