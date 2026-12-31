import { useState } from "react"
import {
  keepPreviousData,
  useInfiniteQuery,
  useSuspenseQuery,
  type InfiniteData,
  type UseInfiniteQueryResult,
} from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Seo } from "@/components/Seo"
import { useFiltersPanel } from "@/hooks/useFiltersPanel"
import { useSearchText } from "@/hooks/useSearchText"
import type { FiltersSheetField } from "@/lib/eventFilters"

import { activityName } from "@/features/activity/activityName"
import { useActivityOptions } from "@/features/activity/hooks/useActivityOptions"
import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import { useRemoveFromInterestList } from "@/features/event-interest/hooks/useRemoveFromInterestList"
import { useToggleFreeSpotWatch } from "@/features/event-interest/hooks/useToggleFreeSpotWatch"
import {
  myApplicationsQueryOptions,
  myHostedEventsQueryOptions,
  myInterestedEventsQueryOptions,
} from "@/features/event/api/myEventsQueryOptions"
import { EventFiltersBar } from "@/features/event/components/listing/EventFiltersBar"
import {
  EventFiltersPanel,
  isPanelOpen,
  panelFiltersButton,
} from "@/features/event/components/listing/EventFiltersPanel"
import {
  MyEventsOverview,
  type MyEventsList,
} from "@/features/event/components/my-events/MyEventsOverview"
import {
  eventsSearchSchema,
  filtersFromSearch,
  hasFilters,
  nonEmpty,
  searchWithFilters,
  type EventFilterChange,
} from "@/features/event/lib/eventsSearch"

import { ApplicationSheet, type ApplicationSheetState } from "./-my-events/ApplicationSheet"
import { FreeLimitNote } from "./-my-events/FreeLimitNote"
import { InterestedWatchLimit } from "./-my-events/InterestedWatchLimit"

// The filters of the event list, and the tab: "Přihlášky" is the default and
// has no param; anything unknown falls back to it. "Pořádám" can also be
// narrowed to the private events.
const myEventsSearchSchema = eventsSearchSchema.extend({
  tab: z.enum(["hosted", "interested"]).optional().catch(undefined),
  private: z
    .union([z.boolean(), z.literal("true")])
    .transform((value) => value === true || value === "true")
    .optional()
    .catch(undefined),
})

/** What the filters offer on every tab; "Pořádám" adds the private events. */
const SHARED_FIELDS: FiltersSheetField[] = ["activity", "when", "location"]
const HOSTED_FIELDS: FiltersSheetField[] = [...SHARED_FIELDS, "private"]

export const Route = createFileRoute("/_ProtectedPages/my-events")({
  component: MyEventsPage,
  validateSearch: myEventsSearchSchema,
})

type Pages<T> = InfiniteData<{ items: T[]; total: number }>

/** The overview's view of one infinite query: all loaded rows and what the button needs. */
function toList<T>(query: UseInfiniteQueryResult<Pages<T>, Error>): MyEventsList<T> {
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    total: query.data?.pages[0]?.total ?? 0,
    isLoading: query.isLoading,
    isStale: query.isPlaceholderData,
    error: query.error,
    // No next page of the previous filter while the new one loads.
    hasMore: query.hasNextPage && !query.isPlaceholderData,
    isLoadingMore: query.isFetchingNextPage,
    // A running fetch is not cancelled by a second ask for the same page.
    onLoadMore: () => void query.fetchNextPage({ cancelRefetch: false }),
    onReload: () => void query.refetch(),
    // Retry what failed: the next page, or the reload that went wrong.
    onRetry: () =>
      void (query.isFetchNextPageError
        ? query.fetchNextPage({ cancelRefetch: false })
        : query.refetch()),
  }
}

// Applications with their state and the events the person
// organizes, with history (what is over goes last), the tab in the URL
// and the search and filters of the event list, shared by every tab; and the
// events saved to "Zajímá mě". The
// layout around the page sends visitors without a session to the sign-in, so
// there is one.
function MyEventsPage() {
  const { t } = useTranslation()
  const { data: session } = useSuspenseQuery(authSessionQueryOptions())
  const userId = session?.user.id ?? ""
  const navigate = Route.useNavigate()
  const search = Route.useSearch()
  const isHostedTab = search.tab === "hosted"
  // A private-only filter left in a link means nothing on the other tabs.
  const { filters, isRangeReversed } = filtersFromSearch(
    isHostedTab ? search : { ...search, private: undefined },
  )
  const fields = isHostedTab ? HOSTED_FIELDS : SHARED_FIELDS
  // Both sit above their list: how much premium lets the member host and watch.
  const limitNoteOf = isHostedTab ? "events" : search.tab === "interested" ? "watching" : null
  // The previous list stays on screen while the next one loads, so typing does not flash.
  const applications = useInfiniteQuery({
    ...myApplicationsQueryOptions(userId, filters),
    placeholderData: keepPreviousData,
  })
  const hosted = useInfiniteQuery({
    ...myHostedEventsQueryOptions(userId, filters),
    placeholderData: keepPreviousData,
  })
  const interested = useInfiniteQuery({
    ...myInterestedEventsQueryOptions(userId, filters),
    placeholderData: keepPreviousData,
  })
  // A removed row leaves at once; the toast offers it back.
  const interestRemoval = useRemoveFromInterestList()
  // The row switches the watching at once; a failure reloads the list.
  const toggleWatch = useToggleFreeSpotWatch(userId)
  const activityOptions = useActivityOptions()
  const filtersPanel = useFiltersPanel()
  const onFiltersChange = (next: EventFilterChange) =>
    void navigate({ search: (previous) => searchWithFilters(previous, next) })
  const [searchText, setSearchText] = useSearchText(
    filters.search,
    (next) =>
      void navigate({
        search: (previous) => ({ ...previous, q: nonEmpty(next) }),
        replace: true,
      }),
  )
  // Clearing keeps the tab.
  const clearFilters = () => {
    setSearchText("")
    void navigate({ search: (previous) => ({ tab: previous.tab }) })
  }
  const applicationList = toList(applications)
  const interestedList = toList(interested)
  const remainingInterested = interestedList.items.filter(
    (event) => !interestRemoval.hiddenIds.has(event.id),
  )
  // The row's menu opens the same dialog as the event detail. The event
  // stays chosen after the sheet closes, so it animates out with its content.
  const [sheet, setSheet] = useState<ApplicationSheetState>({ eventId: null, step: null })

  return (
    <>
      <Seo title={t("myEvents.title")} />
      <section className="mx-auto w-full max-w-page px-page py-6 md:py-12">
        <h1 className="typo-h1 text-foreground">{t("myEvents.title")}</h1>
        {/* On a large screen the filters are open beside both tabs. */}
        <div className="mt-6 xl:grid xl:grid-cols-[auto_minmax(0,1fr)] xl:items-start xl:gap-8">
          <EventFiltersPanel
            filters={filters}
            onFiltersChange={onFiltersChange}
            panel={filtersPanel}
            fields={fields}
            activityOptions={activityOptions.options}
            activitiesState={activityOptions.state}
            sortNote={t("myEvents.sortNote")}
            className="xl:sticky xl:top-20 xl:max-h-[calc(100svh-6rem)] xl:overflow-y-auto"
          />
          <MyEventsOverview
            applications={applicationList}
            hosted={toList(hosted)}
            interested={{
              ...interestedList,
              items: remainingInterested,
              total: Math.max(
                0,
                interestedList.total - (interestedList.items.length - remainingInterested.length),
              ),
            }}
            onRemoveInterest={(event) => interestRemoval.remove(event.id)}
            onToggleWatch={(event, shouldWatch) =>
              toggleWatch.mutate({ eventId: event.id, shouldWatch })
            }
            tab={search.tab ?? "applications"}
            isFiltered={hasFilters(filters)}
            onClearFilters={clearFilters}
            filters={
              <>
                <EventFiltersBar
                  filters={filters}
                  isRangeReversed={isRangeReversed}
                  searchText={searchText}
                  onSearchTextChange={setSearchText}
                  fields={fields}
                  activityOptions={activityOptions.options}
                  activitiesState={activityOptions.state}
                  sortNote={t("myEvents.sortNote")}
                  onFiltersChange={onFiltersChange}
                  onOpenFilters={panelFiltersButton(filtersPanel)}
                  shouldShowChips={!isPanelOpen(filtersPanel)}
                />
                {limitNoteOf ? (
                  <FreeLimitNote
                    userId={userId}
                    of={limitNoteOf}
                  />
                ) : null}
              </>
            }
            activityLabel={(activity) => activityName(t, activity)}
            onApplicationAction={(step, application) =>
              setSheet({ eventId: application.event.id, step })
            }
          />
        </div>
      </section>
      <InterestedWatchLimit
        toggleWatch={toggleWatch}
        isListSettled={!interested.isPending}
      />
      <ApplicationSheet
        applications={applicationList.items}
        state={sheet}
        onStepChange={(step) => setSheet((shown) => ({ ...shown, step }))}
      />
    </>
  )
}
