import { useTranslation } from "react-i18next"

import { freeCount, LAST_SEATS, type SeatsPhase } from "@/components/hobbyhub/seats/capacity"
import type { Seats } from "@/components/hobbyhub/seats/seats"
import { cn } from "@/lib/utils"

type FreeSeatsLabelProps = Omit<Seats, "min"> & {
  /** A running event takes nobody, so it says that it runs; one that is over says nothing. */
  phase?: SeatsPhase
  /** `sm` for rows and pills, where the words stand right beside the seats. */
  size?: "md" | "sm"
  className?: string
}

/**
 * Volná místa — what someone choosing an event needs to know: how many seats
 * are free, never how many are missing to the minimum (that is the
 * organizer's number, `MinimumLabel`). The last three are violet, like a seat
 * the viewer would take.
 */
export function FreeSeatsLabel({
  taken,
  max,
  phase = "upcoming",
  size = "md",
  className,
}: FreeSeatsLabelProps) {
  const { t } = useTranslation()
  if (phase === "over") return null

  const free = freeCount({ taken, max })
  const isRunning = phase === "running"
  const isLast = !isRunning && free > 0 && free <= LAST_SEATS

  return (
    <span
      className={cn(
        "whitespace-nowrap",
        size === "sm" ? "typo-small" : "typo-note",
        isLast
          ? "font-semibold text-highlight"
          : isRunning || free === 0
            ? "text-muted-foreground"
            : "text-foreground",
        className,
      )}
    >
      {isRunning
        ? t("hobbyhub.capacity.running")
        : free === 0
          ? t("hobbyhub.capacity.freeNone")
          : t(isLast ? "hobbyhub.capacity.last" : "hobbyhub.capacity.free", { count: free })}
    </span>
  )
}
