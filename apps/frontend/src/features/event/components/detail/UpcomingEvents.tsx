import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { EventCard } from "@/components/hobbyhub/cards/EventCard"
import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { Loader } from "@/components/hobbyhub/Loader"
import { cn } from "@/lib/utils"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import { EventsLoadError } from "@/features/event/components/EventsLoadError"
import { eventMeta, eventWhen } from "@/features/event/lib/eventLabels"

type UpcomingEventsProps = {
  /** Soonest first, already cut to the few the section shows. */
  events: EventListItem[]
  /** Display name of an event's activity; the activity feature owns the translation. */
  activityLabel: (activity: EventListItem["activity"]) => string
  isLoading?: boolean
  error?: Error | null
  onReload?: () => void
  /** Injectable so "today" is stable in tests. */
  now?: Date
}

/** The soonest events as cards, each opening its detail. */
export function UpcomingEvents({
  events,
  activityLabel,
  isLoading,
  error,
  onReload,
  now = new Date(),
}: UpcomingEventsProps) {
  const { t, i18n } = useTranslation()

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader
          variant="player"
          label={t("events.list.loading")}
        />
      </div>
    )
  }

  // A failed refetch in the background keeps the data; show the cards, not the error.
  if (error && events.length === 0) {
    return (
      <EventsLoadError
        error={error}
        onRetry={onReload}
      />
    )
  }

  if (events.length === 0) {
    return <p className="typo-body text-muted-foreground">{t("landing.upcoming.empty")}</p>
  }

  return (
    // More room adds a column, the cards keep their width (#224): `md` and `lg`
    // show two full rows of six, the last two wait for the fourth column. A phone
    // swipes through the six in one strip, the next card peeking in from the right
    // (#216; a deliberate exception to "no carousels" in DESIGN.md).
    <ul className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [--seat-delay:900ms] md:grid md:snap-none md:grid-cols-2 md:gap-4 md:overflow-visible md:pb-0 lg:grid-cols-3 2xl:grid-cols-4">
      {events.map((event, index) => (
        <li
          key={event.id}
          className={cn(
            "w-[85%] shrink-0 snap-start md:w-auto md:shrink",
            index >= 6 && "max-2xl:hidden",
          )}
        >
          <Link
            to="/events/$eventId"
            params={{ eventId: event.id }}
            className="group block h-full rounded-xl transition-transform duration-200 ease-out outline-none focus-visible:ring-[3px] focus-visible:ring-ring motion-safe:hover:-translate-y-0.5"
          >
            <EventCard
              isAnimated
              className="h-full transition-colors duration-200 group-hover:border-primary group-focus-visible:border-primary"
              title={event.title}
              isPromoted={event.isPromoted || event.isTopped}
              when={eventWhen(t, event.startAt, now, i18n.language)}
              meta={eventMeta(t, event, activityLabel(event.activity))}
              taken={event.takenCount}
              min={event.minParticipants}
              max={event.maxParticipants}
              // The title next to it says what the photo shows.
              photo={eventPhotoOf(event.imageUrl)}
              activity={event.activity.icon}
            />
          </Link>
        </li>
      ))}
    </ul>
  )
}
