import { useTranslation } from "react-i18next"

import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { PromotedMark } from "@/components/hobbyhub/premium/PromotedMark"
import { missingCount } from "@/components/hobbyhub/seats/capacity"
import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { cn } from "@/lib/utils"

type EventCardProps = {
  title: string
  /** #300, #298: promoted or topped; a gold crown follows the title. */
  isPromoted?: boolean
  /** Short when label, e.g. "Dnes 19:00". */
  when: string
  /** Place and level, e.g. "ZŠ Kobylisy · pokročilí". */
  meta: string
  taken: number
  /** People needed for the event to happen; "chybí N" counts towards this. */
  min: number
  /** Seats on the roster. */
  max: number
  /** Without a photo the card shows the activity's icon on a muted band. */
  photo?: { src: string; alt: string }
  /** Icon key of the activity (`ACTIVITIES`); unknown keys leave the band empty. */
  activity?: string
  /** Seats pop in one by one on first render. */
  isAnimated?: boolean
  className?: string
}

/**
 * Karta akce (vzhled Soupiska) — a photo, title with a time pill and the
 * roster band. The event card is the only xl card; no gradient, no shadow.
 * The dark "chybí N" pill is one of the few places signal is allowed.
 */
export function EventCard({
  title,
  isPromoted = false,
  when,
  meta,
  taken,
  min,
  max,
  photo,
  activity,
  isAnimated = false,
  className,
}: EventCardProps) {
  const { t } = useTranslation()
  // The same count as the event list and the detail: missing to the minimum.
  const missing = missingCount({ taken, min })

  return (
    <article
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card",
        className,
      )}
    >
      {photo ? (
        <img
          src={photo.src}
          alt={photo.alt}
          className="h-24 w-full object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-105"
        />
      ) : (
        <div
          aria-hidden
          className="flex h-24 w-full items-center justify-center bg-muted text-muted-foreground"
        >
          {activity && isActivityKey(activity) ? (
            <ActivityIcon
              activity={activity}
              className="size-8"
            />
          ) : null}
        </div>
      )}
      <div className="flex flex-col gap-1 px-3.5 py-3">
        <div className="flex items-center justify-between gap-3">
          {/* A long title shortens itself, never the crown after it. */}
          <h3 className="flex min-w-0 typo-title text-foreground">
            <span className="truncate">{title}</span>
            {isPromoted ? (
              <span className="shrink-0 pl-1">
                <PromotedMark />
              </span>
            ) : null}
          </h3>
          <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.75 typo-small text-accent-foreground">
            {when}
          </span>
        </div>
        <p className="typo-small text-muted-foreground">{meta}</p>
      </div>
      {/* The roster wraps in its own column and the status stays top right, so a
          big roster never pushes it onto a line of its own; the band sits at the
          card's foot, so cards of one row end on the same line. */}
      <div className="mt-auto grid grid-cols-[1fr_auto] items-start gap-2 bg-accent px-3.5 py-2.5">
        <RosterSeats
          size="sm"
          taken={taken}
          min={min}
          capacity={max}
          maxVisible={10}
          isAnimated={isAnimated}
        />
        {missing > 0 ? (
          <span className="shrink-0 rounded-full bg-signal px-2.5 py-0.75 typo-small text-signal-foreground">
            {t("hobbyhub.capacity.missing", { count: missing })}
          </span>
        ) : (
          <StatusBadge status="approved">{t("hobbyhub.capacity.full")}</StatusBadge>
        )}
      </div>
    </article>
  )
}
