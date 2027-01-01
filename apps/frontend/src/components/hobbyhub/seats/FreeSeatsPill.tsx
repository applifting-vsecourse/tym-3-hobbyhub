import type { SeatsPhase } from "@/components/hobbyhub/seats/capacity"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"
import type { Seats } from "@/components/hobbyhub/seats/seats"
import { cn } from "@/lib/utils"

type FreeSeatsPillProps = Omit<Seats, "min"> & { phase?: SeatsPhase; className?: string }

/** The words of `FreeSeatsLabel` on a tinted or dark band, where bare text would get lost. */
export function FreeSeatsPill({ phase = "upcoming", className, ...seats }: FreeSeatsPillProps) {
  // An event that is over has no words, and an empty pill would look like a mistake.
  if (phase === "over") return null
  return (
    <span className={cn("flex shrink-0 rounded-full bg-card px-2.5 py-0.75", className)}>
      <FreeSeatsLabel
        {...seats}
        phase={phase}
        size="sm"
      />
    </span>
  )
}
