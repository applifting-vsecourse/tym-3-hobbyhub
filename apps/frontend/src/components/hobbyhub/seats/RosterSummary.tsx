import { useTranslation } from "react-i18next"

import { capacityLabel, freeCount, missingCount } from "@/components/hobbyhub/seats/capacity"
import { OpenSeat } from "@/components/hobbyhub/seats/OpenSeat"
import type { Seats } from "@/components/hobbyhub/seats/seats"
import { cn } from "@/lib/utils"

const SUMMARY_OPEN_SEATS = 3

/**
 * Soupiska v souhrnu — a big roster on a card: one filled seat with the
 * number of people going, then only the seats still open (at most three), so
 * a card for twenty people stays one line. Dashed is missing to the minimum,
 * a plain ring free above it, as everywhere.
 */
export function RosterSummary({ taken, min, max, className }: Seats & { className?: string }) {
  const { t } = useTranslation()
  const filled = Math.min(Math.max(taken, 0), max)
  const free = freeCount({ taken: filled, max })
  const missing = missingCount({ taken: filled, min })

  return (
    <div
      role="img"
      aria-label={capacityLabel(t, { taken: filled, min: Math.min(min, max), max })}
      className={cn("flex items-center gap-1", className)}
    >
      <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1 typo-caption font-semibold tracking-normal text-primary-foreground">
        {filled}
      </span>
      {Array.from({ length: Math.min(free, SUMMARY_OPEN_SEATS) }, (_, index) => (
        <OpenSeat
          key={index}
          isMissing={index < missing}
        />
      ))}
      {free > SUMMARY_OPEN_SEATS ? (
        <span
          aria-hidden
          className="typo-text text-muted-foreground"
        >
          {t("hobbyhub.capacity.moreSeats")}
        </span>
      ) : null}
    </div>
  )
}
