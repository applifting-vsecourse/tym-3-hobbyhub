import { keepPreviousData, useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { FilterChip } from "@/components/hobbyhub/filters/FilterChip"
import { Seo } from "@/components/Seo"
import { useNow } from "@/hooks/useNow"
import { useSearchText } from "@/hooks/useSearchText"
import type { FiltersSheetField } from "@/lib/eventFilters"

import { activityName } from "@/features/activity/activityName"
import { useActivityOptions } from "@/features/activity/hooks/useActivityOptions"
import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import { myHistoryQueryOptions } from "@/features/event/api/myEventsQueryOptions"
import { EventFiltersBar } from "@/features/event/components/listing/EventFiltersBar"
import { PagedListBody } from "@/features/event/components/my-events/PagedListBody"
import { PastEvents } from "@/features/event/components/my-events/PastEvents"
import { NoMatchingEvents } from "@/features/event/components/NoMatchingEvents"
import {
  eventsSearchSchema,
  filtersFromSearch,
  hasFilters,
  nonEmpty,
  searchWithFilters,
} from "@/features/event/lib/eventsSearch"
import { toPagedList } from "@/features/event/lib/pagedList"

const FIELDS: FiltersSheetField[] = ["activity", "when", "location", "private"]

const ROLES = { guest: "GUEST", host: "HOST" } as const

// The filters of the event list, the side the person was on, and only their
// own private events.
const historySearchSchema = eventsSearchSchema.extend({
  role: z.enum(["guest", "host"]).optional().catch(undefined),
  private: z
    .union([z.boolean(), z.literal("true")])
    .transform((value) => value === true || value === "true")
    .optional()
    .catch(undefined),
})

export const Route = createFileRoute("/_ProtectedPages/my-events/history")({
  validateSearch: historySearchSchema,
  component: HistoryPage,
})

// What is over, was called off, or has nothing more to offer the person. The
// one list of "Moje akce" that grows, so the one with a search and filters.
function HistoryPage() {
  const { t } = useTranslation()
  const { data: session } = useSuspenseQuery(authSessionQueryOptions())
  const userId = session?.user.id ?? ""
  const navigate = Route.useNavigate()
  const search = Route.useSearch()
  const now = useNow()
  const { filters, isRangeReversed } = filtersFromSearch(search)
  const isFiltered = search.role !== undefined || hasFilters(filters)
  const activityOptions = useActivityOptions()
  const list = toPagedList(
    useInfiniteQuery({
      ...myHistoryQueryOptions(userId, {
        ...filters,
        role: search.role ? ROLES[search.role] : undefined,
      }),
      // The previous list stays on screen while the next one loads, so typing does not flash.
      placeholderData: keepPreviousData,
    }),
  )
  const [searchText, setSearchText] = useSearchText(
    filters.search,
    (next) =>
      void navigate({
        search: (previous) => ({ ...previous, q: nonEmpty(next) }),
        replace: true,
      }),
  )

  return (
    <>
      <Seo title={t("myEvents.history.title")} />
      <section className="mx-auto flex w-full max-w-column-5xl flex-col gap-6 px-page py-6 md:py-12">
        <div>
          <BackLink
            to={ROUTES.myEvents}
            label={t("myEvents.back")}
          />
          <h1 className="typo-h1 text-foreground">{t("myEvents.history.title")}</h1>
        </div>
        <EventFiltersBar
          filters={filters}
          isRangeReversed={isRangeReversed}
          searchText={searchText}
          onSearchTextChange={setSearchText}
          searchLabel={t("myEvents.history.search")}
          searchPlaceholder={t("myEvents.history.search")}
          fields={FIELDS}
          activityOptions={activityOptions.options}
          activitiesState={activityOptions.state}
          sortNote={t("myEvents.history.sortNote")}
          onFiltersChange={(next) =>
            void navigate({ search: (previous) => searchWithFilters(previous, next) })
          }
          leadingChips={(["guest", "host"] as const).map((role) => (
            <FilterChip
              key={role}
              pressed={search.role === role}
              onPressedChange={(isPressed) =>
                void navigate({
                  search: (previous) => ({ ...previous, role: isPressed ? role : undefined }),
                })
              }
            >
              {t(`myEvents.history.role.${role}`)}
            </FilterChip>
          ))}
        />
        <PagedListBody
          list={list}
          empty={
            isFiltered ? (
              <NoMatchingEvents
                onClearFilters={() => {
                  setSearchText("")
                  void navigate({ search: {} })
                }}
              />
            ) : (
              <p className="typo-body text-muted-foreground">{t("myEvents.history.empty")}</p>
            )
          }
        >
          {(events) => (
            <PastEvents
              events={events}
              now={now}
              isFiltered={isFiltered}
              activityLabel={(activity) => activityName(t, activity)}
            />
          )}
        </PagedListBody>
      </section>
    </>
  )
}
