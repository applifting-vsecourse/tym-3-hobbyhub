import { useTranslation } from "react-i18next"

import { freeCount, missingCount, type SeatsPhase } from "@/components/hobbyhub/seats/capacity"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"
import type { Seats } from "@/components/hobbyhub/seats/seats"
import { cn } from "@/lib/utils"

/**
 * Minimum — the organizer's side of `FreeSeatsLabel`, on their own events: how
 * many people the event still needs to happen. A full one, or one that no
 * longer takes people, reads the same to both.
 */
export function MinimumLabel({
  taken,
  min,
  max,
  phase = "upcoming",
}: Seats & { phase?: SeatsPhase }) {
  const { t } = useTranslation()
  if (phase !== "upcoming" || freeCount({ taken, max }) === 0) {
    return (
      <FreeSeatsLabel
        taken={taken}
        max={max}
        phase={phase}
        size="sm"
      />
    )
  }
  const missing = missingCount({ taken, min })
  return (
    <span
      className={cn(
        "typo-small whitespace-nowrap",
        missing > 0 ? "text-signal-ink" : "text-success-ink",
      )}
    >
      {missing > 0
        ? t("hobbyhub.capacity.missingToMinimum", { count: missing })
        : t("hobbyhub.capacity.minimumReached")}
    </span>
  )
}
