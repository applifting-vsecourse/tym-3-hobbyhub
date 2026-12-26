import { useTranslation } from "react-i18next"

import { CardFoot } from "@/components/hobbyhub/cards/CardFoot"
import { ClockTime } from "@/components/hobbyhub/cards/ClockTime"
import type { LandingCardBase } from "@/components/hobbyhub/cards/landingCard"
import { Icon } from "@/components/hobbyhub/cards/TicketCard/Icon"
import { PromotedMark } from "@/components/hobbyhub/premium/PromotedMark"
import { cn } from "@/lib/utils"

export type TicketCardProps = LandingCardBase & {
  /** Short day, e.g. "Dnes", "Zítra", "so 21. 11.". */
  day: string
  /** Start time, e.g. "19:00". */
  time: string
  /** Approximate place, e.g. "Hala Letná, Praha 7". */
  place: string
}

// A half circle cut out of the card's edge where the ticket tears off.
const NOTCH = "absolute left-21.75 size-4 rounded-full border border-hairline bg-background"

/**
 * Vstupenka — the card of "Ve tvém okolí": a stub with the day,
 * the time and the activity, torn off along a dashed line from the body with
 * the event. The stub is a quiet violet tint, stamped `success` or `pending`
 * once the viewer holds a seat or asked for one; no photo, so an organizer's
 * picture can never hide the time.
 */
export function TicketCard({
  title,
  day,
  time,
  place,
  activity,
  taken,
  min,
  max,
  viewerState = null,
  isPromoted = false,
  className,
}: TicketCardProps) {
  const { t } = useTranslation()

  return (
    <article
      className={cn(
        "relative flex h-full overflow-hidden rounded-tile border border-hairline bg-card",
        className,
      )}
    >
      {/* The stub is stamped once the viewer is in: green with a seat, the
          waiting colour with a request. The foot always keeps the seats. */}
      <div
        className={cn(
          "flex w-24 shrink-0 flex-col items-center justify-center gap-1 border-r border-dashed border-hairline-strong px-2 py-4 text-center",
          viewerState === "JOINED"
            ? "bg-success-soft text-success-ink"
            : viewerState === "PENDING"
              ? "bg-pending-soft text-pending-ink"
              : "bg-primary/14 text-highlight",
        )}
      >
        <span className="typo-small">{day}</span>
        <ClockTime
          time={time}
          className="typo-ticket-time"
        />
        <Icon
          activity={activity}
          className="size-6"
        />
        {viewerState ? (
          <span className="typo-caption">
            {viewerState === "JOINED"
              ? t("hobbyhub.viewerState.joined")
              : t("hobbyhub.viewerState.waiting")}
          </span>
        ) : null}
      </div>
      <span
        aria-hidden
        className={cn(NOTCH, "-top-2.25")}
      />
      <span
        aria-hidden
        className={cn(NOTCH, "-bottom-2.25")}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4.5">
        <h3 className="line-clamp-2 typo-ticket-title text-foreground">
          {title}
          {isPromoted ? <PromotedMark /> : null}
        </h3>
        <p className="truncate typo-note text-muted-foreground">{place}</p>
        <CardFoot
          taken={taken}
          min={min}
          max={max}
        />
      </div>
    </article>
  )
}
