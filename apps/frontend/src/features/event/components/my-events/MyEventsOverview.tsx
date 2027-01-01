import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"
import { Loader } from "@/components/hobbyhub/Loader"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"
import { useNow } from "@/hooks/useNow"
import { cn } from "@/lib/utils"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import type {
  HostedEvent,
  InterestedEvent,
  MyApplication,
} from "@/features/event/api/myEventsSchemas"
import { EventHostLine } from "@/features/event/components/EventHostLine"
import { EventsLoadError } from "@/features/event/components/EventsLoadError"
import type { ApplicationAction } from "@/features/event/components/my-events/applicationAction"
import { ApplicationActionMenu } from "@/features/event/components/my-events/MyEventsOverview/ApplicationActionMenu"
import { BADGES } from "@/features/event/components/my-events/MyEventsOverview/badges"
import { InterestedEmpty } from "@/features/event/components/my-events/MyEventsOverview/InterestedEmpty"
import { InterestedEvents } from "@/features/event/components/my-events/MyEventsOverview/InterestedEvents"
import { LoadMore } from "@/features/event/components/my-events/MyEventsOverview/LoadMore"
import type { MyEventsTab } from "@/features/event/components/my-events/MyEventsOverview/myEventsTab"
import { MyEventsTabs } from "@/features/event/components/my-events/MyEventsOverview/MyEventsTabs"
import { RateParticipantsMenu } from "@/features/event/components/my-events/MyEventsOverview/RateParticipantsMenu"
import { NoMatchingEvents } from "@/features/event/components/NoMatchingEvents"
import { eventClock, eventDate, eventMeta, eventPrice } from "@/features/event/lib/eventLabels"
import { eventSeatsOf } from "@/features/event/lib/eventSeats"

/** Only while the event has not started: after that the server would refuse both. */
export function applicationActionOf(
  { status, event }: MyApplication,
  now: Date,
): ApplicationAction | null {
  if (event.startAt <= now) return null
  if (status === "PENDING") return "withdraw"
  if (status === "APPROVED") return "cancel"
  return null
}

/** What the overview needs to know about one of its two lists. */
export type MyEventsList<T> = {
  items: T[]
  /** All rows that match the filter, which can be more than the ones loaded. */
  total: number
  isLoading: boolean
  /** The rows are those of the previous filter while the new ones load. */
  isStale?: boolean
  error: Error | null
  hasMore: boolean
  isLoadingMore: boolean
  onLoadMore: () => void
  onReload: () => void
  /** Retries what failed after rows were loaded: the next page or a reload. */
  onRetry: () => void
}

type MyEventsOverviewProps = {
  applications: MyEventsList<MyApplication>
  /** The organizer's own events; `isHidden` marks one an administrator hid. */
  hosted: MyEventsList<
    EventListItem & Partial<Pick<HostedEvent, "isHidden" | "participantsToRate">>
  >
  /**
   * The events on the person's "Zajímá mě" list, what is still on first.
   * Rows on their way out (removed, the toast still offering "Vrátit") are
   * already left out, and `total` no longer counts them.
   */
  interested: MyEventsList<InterestedEvent>
  /** Takes an event off the "Zajímá mě" list; the page offers the way back. */
  onRemoveInterest?: (event: InterestedEvent) => void
  /** Starts (`true`) or stops watching a saved full event for a free seat. */
  onToggleWatch?: (event: InterestedEvent, shouldWatch: boolean) => void
  /** The list on screen, from the URL. */
  tab: MyEventsTab
  /** Search and filters of both lists, shown under the tabs. */
  filters?: ReactNode
  /** Some filter is on, so an empty list means "nothing matches", not "nothing yet". */
  isFiltered?: boolean
  onClearFilters?: () => void
  /** Display name of an event's activity; the activity feature owns the translation. */
  activityLabel: (activity: EventListItem["activity"]) => string
  /**
   * Opens the dialog for the row's action, which the page owns. Without
   * it the rows have no menu.
   */
  onApplicationAction?: (action: ApplicationAction, application: MyApplication) => void
  /**
   * Injectable so "today" is stable in tests. Without it the overview renews
   * the time every minute, so a page left open stops offering an action once
   * its event starts.
   */
  now?: Date
}

/**
 * The person's applications with their state, and the events
 * they organize — what is still on first, then the rest — with the search and
 * filters of the event list.
 */
export function MyEventsOverview({
  applications,
  hosted,
  interested,
  onRemoveInterest,
  onToggleWatch,
  tab,
  filters,
  isFiltered = false,
  onClearFilters,
  activityLabel,
  onApplicationAction,
  now: fixedNow,
}: MyEventsOverviewProps) {
  const { t, i18n } = useTranslation()
  const tickingNow = useNow()
  const now = fixedNow ?? tickingNow

  if (applications.isLoading && hosted.isLoading && interested.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader
          variant="player"
          label={t("myEvents.loading")}
        />
      </div>
    )
  }

  // The "Zajímá mě" tab explains itself when it is empty, so a link to
  // it never lands on the overview's general "nothing here".
  const isNothingYet =
    tab !== "interested" &&
    !isFiltered &&
    [applications, hosted, interested].every(
      (list) => !list.error && !list.isLoading && list.total === 0,
    )
  if (isNothingYet) {
    return (
      <div
        role="status"
        className="flex flex-col items-start gap-3"
      >
        <h2 className="typo-h3 text-foreground">{t("myEvents.empty.title")}</h2>
        <p className="typo-body text-muted-foreground">{t("myEvents.empty.description")}</p>
        <Button
          asChild
          className="w-full sm:w-auto"
        >
          <Link to={ROUTES.events}>{t("myEvents.empty.find")}</Link>
        </Button>
      </div>
    )
  }

  // Once one of the organizer's rows has a menu, the others keep its
  // room, so the seats stay in one column down the list.
  const hasHostedMenu = hosted.items.some((event) => (event.participantsToRate ?? 0) > 0)

  const row = (
    event: EventListItem &
      Partial<Pick<HostedEvent, "isHidden" | "participantsToRate" | "visibility">>,
    application?: MyApplication,
  ) => {
    const status = application?.status
    const isToRate = !application && (event.participantsToRate ?? 0) > 0
    const action = application && onApplicationAction ? applicationActionOf(application, now) : null
    const menu =
      application && (action || application.canRateOrganizer) ? (
        <ApplicationActionMenu
          application={application}
          action={action}
          onAction={onApplicationAction}
        />
      ) : isToRate ? (
        <RateParticipantsMenu event={event} />
      ) : null
    // Wide: a row with nothing to offer (decided, or over and rated) keeps the
    // menu's room, so the seats stay in one column down the list.
    // Narrow: the seats sit under the title, so there is no column to keep.
    const shouldKeepMenuRoom =
      !menu && (application ? onApplicationAction !== undefined : hasHostedMenu)

    return (
      // The row's top line runs under the menu too. The item measures itself
      // (a container) to know where the menu goes.
      <li
        key={event.id}
        className="@container relative flex items-center gap-1 border-t border-border"
      >
        <Link
          to="/events/$eventId"
          params={{ eventId: event.id }}
          className="-ml-3 block min-w-0 flex-1 rounded-lg pr-1 pl-3 transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ScheduleRow
            day={eventDate(t, event.startAt, now, i18n.language)}
            time={eventClock(t, event.startAt, now, i18n.language)}
            title={event.title}
            isPromoted={event.isPromoted || event.isTopped}
            isPrivate={event.visibility === "PRIVATE"}
            subtitle={eventMeta(t, event, activityLabel(event.activity))}
            {...eventSeatsOf(event, now, application?.isEventCancelled)}
            // On their own events the organizer counts the people still missing.
            seatsText={application ? "free" : "minimum"}
            // The title next to it says what the photo shows.
            photo={eventPhotoOf(event.imageUrl)}
            activity={event.activity.icon}
            // Who runs it says nothing new on the person's own events.
            details={
              application ? <EventHostLine event={event} /> : eventPrice(t, event, i18n.language)
            }
            className="border-t-0"
            hasCornerMenu={menu !== null}
            badge={
              status ? (
                <span className="flex flex-wrap gap-2">
                  <StatusBadge status={BADGES[status]}>
                    {t(`myEvents.status.${status}`)}
                  </StatusBadge>
                  {/* Says there is something to do; the menu beside
                      the row does it. */}
                  {application?.canRateOrganizer ? (
                    <StatusBadge status="pending">{t("myEvents.awaitingRating")}</StatusBadge>
                  ) : null}
                </span>
              ) : event.isHidden ? (
                // Only the organizer still sees it; the detail says why.
                <StatusBadge status="neutral">{t("myEvents.hidden")}</StatusBadge>
              ) : isToRate ? (
                // Something to do; the menu beside the row does it.
                <StatusBadge status="pending">{t("myEvents.awaitingRating")}</StatusBadge>
              ) : undefined
            }
          />
        </Link>
        {/* Next to the link, not inside it: a button in an anchor is not valid
            HTML, and a tap on it must not open the detail. Narrow: over the
            row's top right corner, where the title leaves it room;
            wide: beside the row. The item switches at the same 48rem as the
            row, so the menu never lies over a wide row's seats. */}
        {menu ? (
          <div className="absolute top-1 right-0 @3xl:static">{menu}</div>
        ) : shouldKeepMenuRoom ? (
          <span
            aria-hidden
            className="hidden size-11 shrink-0 @3xl:block"
          />
        ) : null}
      </li>
    )
  }

  // One tab's body: loading, a failed first load, the rows with "load more", or "nothing here".
  const body = <T,>(list: MyEventsList<T>, empty: ReactNode, render: (items: T[]) => ReactNode) => {
    if (list.isLoading) {
      return (
        <div className="flex justify-center py-12">
          <Loader
            variant="player"
            label={t("myEvents.loading")}
          />
        </div>
      )
    }
    if (list.error && list.items.length === 0) {
      return (
        <EventsLoadError
          error={list.error}
          onRetry={list.onReload}
        />
      )
    }
    if (list.items.length === 0) {
      return isFiltered ? <NoMatchingEvents onClearFilters={onClearFilters} /> : empty
    }
    return (
      <div className="flex flex-col">
        {render(list.items)}
        {list.error ? (
          // A later page or a reload failed: keep what is loaded and retry just that.
          <EventsLoadError
            error={list.error}
            onRetry={list.onRetry}
          />
        ) : list.hasMore ? (
          <LoadMore
            isLoading={list.isLoadingMore}
            onLoadMore={list.onLoadMore}
          />
        ) : null}
      </div>
    )
  }

  const label = (list: MyEventsList<unknown>, key: MyEventsTab) =>
    list.isLoading
      ? t(`myEvents.tabs.${key}`)
      : t(`myEvents.tabs.${key}WithCount`, { count: list.total })

  const active = tab === "hosted" ? hosted : tab === "interested" ? interested : applications

  const emptyText = (key: "myEvents.applications.empty" | "myEvents.hosted.empty") => (
    <p className="typo-body text-muted-foreground">{t(key)}</p>
  )

  return (
    <div className="flex flex-col gap-6">
      <MyEventsTabs
        active={tab}
        labels={{
          applications: label(applications, "applications"),
          hosted: label(hosted, "hosted"),
          interested: label(interested, "interested"),
        }}
      />
      {filters}
      <div
        aria-busy={active.isStale}
        // The previous list stays until the new one arrives; show that it is stale.
        className={cn(active.isStale && "opacity-60 transition-opacity")}
      >
        {tab === "hosted"
          ? body(hosted, emptyText("myEvents.hosted.empty"), (events) => (
              <ul>{events.map((event) => row(event))}</ul>
            ))
          : tab === "interested"
            ? body(interested, <InterestedEmpty />, (events) => (
                <InterestedEvents
                  events={events}
                  now={now}
                  activityLabel={activityLabel}
                  onRemove={onRemoveInterest}
                  onToggleWatch={onToggleWatch}
                />
              ))
            : body(applications, emptyText("myEvents.applications.empty"), (items) => (
                <ul>{items.map((application) => row(application.event, application))}</ul>
              ))}
      </div>
    </div>
  )
}
