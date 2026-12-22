import { useTranslation } from "react-i18next"

import { ActivityAvatar, AVATAR_KINDS } from "@/components/hobbyhub/profile/ActivityAvatar"
import {
  capacityLabel,
  ROSTER_SUMMARY_ABOVE,
  seatStates,
} from "@/components/hobbyhub/seats/capacity"
import { OpenSeat } from "@/components/hobbyhub/seats/OpenSeat"
import { RosterSummary } from "@/components/hobbyhub/seats/RosterSummary"
import type { Seats } from "@/components/hobbyhub/seats/seats"

/** The roster of a card: seat by seat while it fits on a line, summed up above that. */
export function CardSeats({ taken, min, max }: Seats) {
  const { t } = useTranslation()
  if (max > ROSTER_SUMMARY_ABOVE) {
    return (
      <RosterSummary
        taken={taken}
        min={min}
        max={max}
        className="shrink-0"
      />
    )
  }

  const seats = { taken: Math.min(taken, max), min: Math.min(min, max), max }
  return (
    <div
      role="img"
      aria-label={capacityLabel(t, seats)}
      className="flex shrink-0 items-center gap-1"
    >
      {/* Seats have no identity beyond their position. */}
      {seatStates(seats).map((state, index) =>
        state === "taken" ? (
          <ActivityAvatar
            key={index}
            size="xs"
            avatar={AVATAR_KINDS[index % AVATAR_KINDS.length] ?? "florbalista"}
          />
        ) : (
          <OpenSeat
            key={index}
            isMissing={state === "missing"}
          />
        ),
      )}
    </div>
  )
}
