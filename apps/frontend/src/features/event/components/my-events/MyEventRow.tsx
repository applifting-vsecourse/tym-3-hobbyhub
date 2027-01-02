import type { ComponentProps, ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { EventLinkRow } from "@/components/hobbyhub/cards/EventLinkRow"
import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import { EventHostLine } from "@/features/event/components/EventHostLine"
import { eventClock, eventDate, eventMeta, eventPrice } from "@/features/event/lib/eventLabels"
import { eventSeatsOf } from "@/features/event/lib/eventSeats"

/** Display name of an event's activity; the activity feature owns the translation. */
export type ActivityLabel = (activity: EventListItem["activity"]) => string

type MyEventRowProps = Pick<
  ComponentProps<typeof EventLinkRow>,
  "badge" | "isPrivate" | "menu" | "shouldKeepMenuRoom" | "action" | "shouldKeepActionRoom"
> & {
  event: EventListItem
  now: Date
  activityLabel: ActivityLabel
  /** The person organizes it: who runs it says nothing new, and people missing to the minimum do. */
  isHost?: boolean
  /** Nobody takes a seat on it any more, whatever its date says: no word about the free ones. */
  isClosed?: boolean
  /** Under a heading that names the month: the year is there already. */
  hasYearAbove?: boolean
  badge?: ReactNode
}

/** One event of "Moje akce", the same in every list of it. */
export function MyEventRow({
  event,
  now,
  activityLabel,
  isHost = false,
  isClosed = false,
  hasYearAbove = false,
  ...row
}: MyEventRowProps) {
  const { t, i18n } = useTranslation()

  return (
    <EventLinkRow
      {...row}
      eventId={event.id}
      day={eventDate(t, event.startAt, now, i18n.language, hasYearAbove)}
      time={eventClock(t, event.startAt, now, i18n.language)}
      title={event.title}
      isPromoted={event.isPromoted || event.isTopped}
      subtitle={eventMeta(t, event, activityLabel(event.activity))}
      {...eventSeatsOf(event, now, isClosed)}
      seatsText={isHost ? "minimum" : "free"}
      // The title next to it says what the photo shows.
      photo={eventPhotoOf(event.imageUrl)}
      activity={event.activity.icon}
      details={isHost ? eventPrice(t, event, i18n.language) : <EventHostLine event={event} />}
    />
  )
}
