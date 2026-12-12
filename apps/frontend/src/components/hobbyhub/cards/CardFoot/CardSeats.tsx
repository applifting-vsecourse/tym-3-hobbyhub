import { ROSTER_SUMMARY_ABOVE } from "@/components/hobbyhub/seats/capacity"
import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"
import { RosterSummary } from "@/components/hobbyhub/seats/RosterSummary"
import type { Seats } from "@/components/hobbyhub/seats/seats"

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
