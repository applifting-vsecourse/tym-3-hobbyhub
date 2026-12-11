import { ROSTER_SUMMARY_ABOVE } from "@/components/hobbyhub/capacity"
import { RosterSeats } from "@/components/hobbyhub/RosterSeats"
import { RosterSummary } from "@/components/hobbyhub/RosterSummary"
import type { Seats } from "@/components/hobbyhub/seats"

/** The roster of a card: seat by seat while it fits on a line, summed up above that. */
export function CardSeats({ taken, min, max, className }: Seats & { className?: string }) {
  return max > ROSTER_SUMMARY_ABOVE ? (
    <RosterSummary
      taken={taken}
      min={min}
      max={max}
      className={className}
    />
  ) : (
    <RosterSeats
      size="sm"
      taken={taken}
      min={min}
      capacity={max}
      className={className}
    />
  )
}
