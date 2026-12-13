import { useTranslation } from "react-i18next"

import { ActivityAvatar } from "@/components/hobbyhub/profile/ActivityAvatar"
import { capacityLabel, freeCount, missingCount } from "@/components/hobbyhub/seats/capacity"
import type { Seats } from "@/components/hobbyhub/seats/seats"
import { cn } from "@/lib/utils"

const SUMMARY_OPEN_SEATS = 3

/**
 * Soupiska v souhrnu (#215) — a big roster on a card: one filled seat with the
 * number of people going, then only the seats still open (at most three), so
 * a card for twenty people stays one line. Dashed is missing to the minimum,
 * a plain ring free above it, as everywhere.
 */
export function RosterSummary({ taken, min, max, className }: Seats & { className?: string }) {
  const { t } = useTranslation()
  const filled = Math.min(Math.max(taken, 0), max)
  const free = freeCount({ taken: filled, max })
  const missing = Math.min(missingCount({ taken: filled, min }), SUMMARY_OPEN_SEATS)
  const shown = Math.min(free, SUMMARY_OPEN_SEATS)

  return (
    <div
      role="img"
      aria-label={capacityLabel(t, { taken: filled, min: Math.min(min, max), max })}
      className={cn("flex items-center gap-0.75", className)}
    >
      <span className="flex h-5.5 min-w-5.5 items-center justify-center rounded-full bg-primary px-1.5 typo-caption text-primary-foreground">
        {filled}
      </span>
      {Array.from({ length: shown }, (_, index) => (
        <ActivityAvatar
          key={index}
          size="xs"
          avatar={index < missing ? "free" : "open"}
        />
      ))}
      {free > SUMMARY_OPEN_SEATS ? (
        <span
          aria-hidden
          className="px-0.5 typo-caption text-muted-foreground"
        >
          {t("hobbyhub.capacity.moreSeats")}
        </span>
      ) : null}
    </div>
  )
}
