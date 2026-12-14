import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"

import type { FriendsEvent } from "@/features/event/api/eventSchemas"
import { FriendsOnEvent } from "@/features/event/components/detail/FriendsOnEvent"
import type { FriendsEventsProps } from "@/features/event/components/friends/friendsEventsProps"
import { eventClock, eventDate, eventMeta } from "@/features/event/lib/eventLabels"

export function FriendsEventRows({
  items,
  activityLabel,
  now,
  label,
}: {
  items: FriendsEvent[]
  activityLabel: FriendsEventsProps["activityLabel"]
  now: Date
  label: string
}) {
  const { t, i18n } = useTranslation()

  return (
    <ul aria-label={label}>
      {items.map(({ event, friends }) => (
        // The link to the event stretches over the row instead of wrapping
        // it: the friends' names in the row lead to their profiles.
        <li
          key={event.id}
          className="relative -mx-3 rounded-lg px-3 transition-colors has-[>a:focus-visible]:ring-[3px] has-[>a:focus-visible]:ring-ring/50 has-[>a:hover]:bg-muted"
        >
          <Link
            to="/events/$eventId"
            params={{ eventId: event.id }}
            aria-label={event.title}
            className="absolute inset-0 rounded-lg outline-none"
          />
          <ScheduleRow
            day={eventDate(t, event.startAt, now, i18n.language)}
            time={eventClock(t, event.startAt, now, i18n.language)}
            title={event.title}
            isPromoted={event.isPromoted || event.isTopped}
            subtitle={eventMeta(t, event, activityLabel(event.activity))}
            taken={event.takenCount}
            min={event.minParticipants}
            max={event.maxParticipants}
            // The title next to it says what the photo shows.
            photo={eventPhotoOf(event.imageUrl)}
            activity={event.activity.icon}
            badge={
              <FriendsOnEvent
                friends={friends}
                period="upcoming"
                variant="line"
              />
            }
          />
        </li>
      ))}
    </ul>
  )
}
