import { useInfiniteQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"
import { Button } from "@/components/ui/button"

import type { GroupEventPeriod, PersonEventPage } from "@/features/event/api/eventSchemas"
import { personEventsQueryOptions } from "@/features/event/api/friendsEventsQueryOptions"
import type { PersonEventsProps } from "@/features/event/components/PersonEvents/personEventsProps"
import { eventClock, eventDate, eventMeta } from "@/features/event/lib/eventLabels"

export function PersonEventList({
  userId,
  period,
  firstPage,
  loadedAt,
  activityLabel,
  now,
}: {
  userId: string
  period: GroupEventPeriod
  firstPage: PersonEventPage
  loadedAt: number
  activityLabel: PersonEventsProps["activityLabel"]
  now: Date
}) {
  const { t, i18n } = useTranslation()
  const query = useInfiniteQuery(
    personEventsQueryOptions(userId, period, { page: firstPage, loadedAt }),
  )
  const events = query.data.pages.flatMap((page) => page.items)

  if (events.length === 0) {
    return (
      <p className="typo-body text-muted-foreground">{t(`events.personEvents.empty.${period}`)}</p>
    )
  }
  return (
    <>
      <ul aria-label={t(`events.personEvents.periods.${period}`)}>
        {events.map((event) => (
          <li key={event.id}>
            <Link
              to="/events/$eventId"
              params={{ eventId: event.id }}
              className="-mx-3 block rounded-lg px-3 transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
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
              />
            </Link>
          </li>
        ))}
      </ul>
      {query.hasNextPage ? (
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto sm:self-start"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("events.personEvents.loadMore")}
        </Button>
      ) : null}
      {query.isFetchNextPageError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("events.personEvents.loadMoreError")}
        </p>
      ) : null}
    </>
  )
}
