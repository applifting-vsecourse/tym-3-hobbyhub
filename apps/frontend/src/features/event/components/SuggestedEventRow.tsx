import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import { eventClock, eventDate, eventPlace } from "@/features/event/lib/eventLabels"
import { eventSeatsOf } from "@/features/event/lib/eventSeats"

type SuggestedEventRowProps = {
  event: EventListItem
  activityLabel: (activity: EventListItem["activity"]) => string
  now: Date
  /** The way to a seat, or where the person stands with it: under the row on a phone, beside it on a computer. */
  action?: ReactNode
}

/**
 * An event the onboarding ends with, as a row of the event list. The distance
 * stands right after the activity: on a phone it would take a line of its own
 * under the seats, and a long name of the place would cut it off behind it.
 */
export function SuggestedEventRow({ event, activityLabel, now, action }: SuggestedEventRowProps) {
  const { t, i18n } = useTranslation()
  const distance = new Intl.NumberFormat(i18n.language, {
    style: "unit",
    unit: "kilometer",
    maximumFractionDigits: 1,
  })

  return (
    <li className="border-t border-border">
      <div className="relative -mx-3 rounded-lg px-3 transition-colors has-[a:hover]:bg-muted md:flex md:items-center md:gap-4">
        {/* The link covers the whole row, the action lies above it: a button
            inside a link would be neither for a keyboard. */}
        <Link
          to="/events/$eventId"
          params={{ eventId: event.id }}
          className="block min-w-0 flex-1 outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-[3px] focus-visible:after:ring-ring"
        >
          <ScheduleRow
            day={eventDate(t, event.startAt, now, i18n.language)}
            time={eventClock(t, event.startAt, now, i18n.language)}
            title={event.title}
            isPromoted={event.isPromoted || event.isTopped}
            subtitle={[
              activityLabel(event.activity),
              event.distanceKm === null ? null : distance.format(event.distanceKm),
              eventPlace(t, event),
            ]
              .filter(Boolean)
              .join(" · ")}
            {...eventSeatsOf(event, now)}
            photo={eventPhotoOf(event.imageUrl)}
            activity={event.activity.icon}
            className="border-t-0"
          />
        </Link>
        {action ? (
          <div className="flex shrink-0 gap-3 pb-3 md:pb-0">
            {/* On a phone the action stands under the texts: this is the date column. */}
            <span
              aria-hidden
              className="w-24 md:hidden"
            />
            <div className="relative z-10">{action}</div>
          </div>
        ) : null}
      </div>
    </li>
  )
}
