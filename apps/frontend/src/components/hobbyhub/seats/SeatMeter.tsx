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

/**
 * Ukazatel míst — capacity drawn as seats at a table instead of a percentage.
 * Long rows break into two even rows, the way the Figma variants do.
 */
export function SeatMeter({ size = "md", phase, className, ...capacity }: SeatMeterProps) {
  const { t } = useTranslation()
  const states = seatStates(capacity)
  // Up to ten seats in one line, in both sizes: a row under an event's title
  // has the width, and one line is easier to count than two.
  const singleRowLimit = 10
  const columns = states.length <= singleRowLimit ? states.length : Math.ceil(states.length / 2)

  return (
    <div
      role="img"
      aria-label={capacityLabel(t, capacity, phase)}
      className={cn("grid w-fit", size === "md" ? "gap-1.5" : "gap-1", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, max-content)` }}
    >
      {states.map((state, index) => (
        <Seat
          // Seats have no identity beyond their position.
          key={index}
          state={state}
          size={size}
        />
      ))}
    </div>
  )
}
