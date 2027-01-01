import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"
import { cn } from "@/lib/utils"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import type { InterestedEvent } from "@/features/event/api/myEventsSchemas"
import { EventHostLine } from "@/features/event/components/EventHostLine"
import { hasInterestedBadge } from "@/features/event/components/my-events/MyEventsOverview/badges"
import { InterestedBadges } from "@/features/event/components/my-events/MyEventsOverview/InterestedBadges"
import { InterestedRowMenu } from "@/features/event/components/my-events/MyEventsOverview/InterestedRowMenu"
import { eventClock, eventDate, eventMeta } from "@/features/event/lib/eventLabels"
import { eventSeatsOf } from "@/features/event/lib/eventSeats"

/**
 * The saved events, the ones still on first; what is over or was called
 * off sits apart under its own heading, quieter, and can still be opened and
 * taken off the list.
 */
export function InterestedEvents({
  events,
  now,
  activityLabel,
  onRemove,
  onToggleWatch,
}: {
  events: InterestedEvent[]
  now: Date
  activityLabel: (activity: EventListItem["activity"]) => string
  onRemove?: (event: InterestedEvent) => void
  onToggleWatch?: (event: InterestedEvent, shouldWatch: boolean) => void
}) {
  const { t, i18n } = useTranslation()
  const upcoming = events.filter((event) => event.state === "UPCOMING")
  const past = events.filter((event) => event.state !== "UPCOMING")

  const row = (event: InterestedEvent) => (
    <li
      key={event.id}
      className="flex items-center gap-1 border-t border-border"
    >
      <Link
        to="/events/$eventId"
        params={{ eventId: event.id }}
        className={cn(
          "-ml-3 block min-w-0 flex-1 rounded-lg pr-1 pl-3 transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
          event.state !== "UPCOMING" && "opacity-60",
        )}
      >
        <ScheduleRow
          day={eventDate(t, event.startAt, now, i18n.language)}
          time={eventClock(t, event.startAt, now, i18n.language)}
          title={event.title}
          isPromoted={event.isPromoted || event.isTopped}
          subtitle={eventMeta(t, event, activityLabel(event.activity))}
          {...eventSeatsOf(event, now, event.state !== "UPCOMING")}
          // The title next to it says what the photo shows.
          photo={eventPhotoOf(event.imageUrl)}
          activity={event.activity.icon}
          details={<EventHostLine event={event} />}
          className="border-t-0"
          badge={
            hasInterestedBadge(event, now) ? (
              <InterestedBadges
                event={event}
                now={now}
              />
            ) : undefined
          }
        />
      </Link>
      {/* Next to the link, not inside it: a button in an anchor is not valid HTML. */}
      {onRemove ? (
        <InterestedRowMenu
          event={event}
          now={now}
          onRemove={onRemove}
          onToggleWatch={onToggleWatch}
        />
      ) : null}
    </li>
  )

  return (
    <div className="flex flex-col gap-8">
      {upcoming.length > 0 ? <ul>{upcoming.map(row)}</ul> : null}
      {past.length > 0 ? (
        <section
          aria-labelledby="interested-past-heading"
          className="flex flex-col gap-3"
        >
          <h2
            id="interested-past-heading"
            className="typo-h3 text-foreground"
          >
            {t("myEvents.interested.pastHeading")}
          </h2>
          <ul>{past.map(row)}</ul>
        </section>
      ) : null}
    </div>
  )
}
