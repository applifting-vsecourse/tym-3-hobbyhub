import type { ReactNode } from "react"

import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { ViewerStateBadge } from "@/components/hobbyhub/cards/CardFoot/ViewerStateBadge"
import { ClockTime } from "@/components/hobbyhub/cards/ClockTime"
import type { ViewerState } from "@/components/hobbyhub/cards/landingCard"
import { PromotedMark } from "@/components/hobbyhub/premium/PromotedMark"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"

type AgendaRowProps = {
  time: string
  title: string
  /** Place, level and organizer with their premium medal; only where there is room for it. */
  details: ReactNode
  taken: number
  /** Seats on the roster. */
  max: number
  activity?: string
  photo?: { src: string; alt: string }
  viewerState?: ViewerState
  isPromoted?: boolean
}

const PHOTO = "h-14 w-14 shrink-0 rounded-md md:h-24 md:w-33"

/** An event in the program of one day on the landing page: a row, not a card. */
export function AgendaRow({
  time,
  title,
  details,
  taken,
  max,
  activity,
  photo,
  viewerState = null,
  isPromoted = false,
}: AgendaRowProps) {
  return (
    <article className="flex items-center gap-4 py-3.5 md:gap-7 md:py-6.5">
      <ClockTime
        time={time}
        className="w-19 shrink-0 typo-clock md:w-31"
      />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 md:gap-1.5">
        <h3 className="line-clamp-2 typo-event transition-colors group-hover:text-highlight">
          {title}
          {isPromoted ? <PromotedMark /> : null}
        </h3>
        <p className="typo-body leading-tight text-muted-foreground max-md:hidden">{details}</p>
        {viewerState ? (
          <ViewerStateBadge state={viewerState} />
        ) : (
          <FreeSeatsLabel
            taken={taken}
            max={max}
            size="sm"
            className="leading-tight md:text-[0.9375rem]"
          />
        )}
      </div>
      {photo ? (
        <img
          src={photo.src}
          alt={photo.alt}
          className={`${PHOTO} object-cover`}
        />
      ) : (
        <span
          aria-hidden
          className={`${PHOTO} flex items-center justify-center bg-muted text-muted-foreground`}
        >
          {activity && isActivityKey(activity) ? (
            <ActivityIcon
              activity={activity}
              className="size-6 md:size-8"
            />
          ) : null}
        </span>
      )}
    </article>
  )
}
