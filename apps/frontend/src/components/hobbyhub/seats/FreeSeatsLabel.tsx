import { useTranslation } from "react-i18next"

import { freeCount, PLENTY_OF_FREE_SEATS } from "@/components/hobbyhub/seats/capacity"
import type { Seats } from "@/components/hobbyhub/seats/seats"
import { cn } from "@/lib/utils"

/**
 * Volná místa — what an attendee needs to know: how many seats are
 * free, never how many are missing to the minimum (that is the organizer's
 * number). One seat left is "Chybíš už jenom ty"; from four on just "Volno".
 */
export function FreeSeatsLabel({
  taken,
  max,
  className,
}: Omit<Seats, "min"> & { className?: string }) {
  const { t } = useTranslation()
  const free = freeCount({ taken, max })

  if (free >= PLENTY_OF_FREE_SEATS) {
    return (
      <span className={cn("typo-label whitespace-nowrap text-success-ink", className)}>
        {t("hobbyhub.capacity.freePlenty")}
      </span>
    )
  }
  if (free === 1) {
    // The viewer's own place, violet like a seat they would take.
    return (
      <span className={cn("typo-label whitespace-nowrap text-highlight", className)}>
        {t("hobbyhub.capacity.freeLast")}
      </span>
    )
  }
  return (
    <span
      className={cn(
        "typo-note whitespace-nowrap",
        free === 0 ? "text-muted-foreground" : "text-foreground",
        className,
      )}
    >
      {free === 0 ? t("hobbyhub.capacity.freeNone") : t("hobbyhub.capacity.free", { count: free })}
    </span>
  )
}
