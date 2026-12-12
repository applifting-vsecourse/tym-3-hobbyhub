import { useTranslation } from "react-i18next"

import { CardFoot } from "@/components/hobbyhub/cards/CardFoot"
import { FriendsGoing } from "@/components/hobbyhub/cards/FriendsGoing"
import type { LandingCardBase } from "@/components/hobbyhub/cards/landingCard"
import { Icon } from "@/components/hobbyhub/cards/TicketCard/Icon"
import { TicketTime } from "@/components/hobbyhub/cards/TicketCard/TicketTime"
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

/**
 * Vstupenka (#215) — the main card of the landing page: a stub with the day,
 * the time and the activity, torn off along a dashed line from the body with
 * the event. The stub is the quiet `accent` surface the time sits on
 * elsewhere, stamped `success` or `pending` once the viewer holds a seat or
 * asked for one; no photo, so an organizer's picture can never hide the time.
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
  friends = [],
  viewerState = null,
  isPromoted = false,
  className,
}: TicketCardProps) {
  const { t } = useTranslation()

  return (
    <article className={cn("grid h-full grid-cols-[5.5rem_1fr] rounded-xl", className)}>
      {/* The stub is stamped once the viewer is in: green with a seat, the
          waiting colour with a request. The foot always keeps the seats. */}
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-0.5 rounded-l-xl border border-r-0 border-border px-2 py-4 text-center",
          viewerState === "JOINED"
            ? "bg-success-soft text-success-ink"
            : viewerState === "PENDING"
              ? "bg-pending-soft text-pending-ink"
              : "bg-accent text-accent-foreground",
        )}
      >
        <span className="typo-caption">{day}</span>
        <TicketTime time={time} />
        <Icon
          activity={activity}
          className="mt-1 size-6"
        />
        {viewerState ? (
          <span className="mt-1.5 typo-caption">
            {viewerState === "JOINED"
              ? t("hobbyhub.viewerState.joined")
              : t("hobbyhub.viewerState.waiting")}
          </span>
        ) : null}
      </div>
      {/* The perforation: a dashed edge with a notch top and bottom, cut out
          of the page's background. */}
      <div className="relative flex min-w-0 flex-col gap-1.5 rounded-r-xl border border-l-0 border-border bg-card p-4 before:absolute before:-top-2 before:-left-2 before:size-4 before:rounded-full before:border before:border-border before:bg-background after:absolute after:-bottom-2 after:-left-2 after:size-4 after:rounded-full after:border after:border-border after:bg-background">
        <span
          aria-hidden
          className="absolute inset-y-2 left-0 border-l-2 border-dashed border-border"
        />
        <h3 className="line-clamp-2 typo-title text-foreground">
          {title}
          {isPromoted ? <PromotedMark /> : null}
        </h3>
        <p className="truncate typo-small text-muted-foreground">{place}</p>
        <FriendsGoing friends={friends} />
        <CardFoot
          taken={taken}
          min={min}
          max={max}
        />
      </div>
    </article>
  )
}
