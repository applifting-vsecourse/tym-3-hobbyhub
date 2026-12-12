import { lazy, Suspense, type ReactNode } from "react"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import type { EventsView } from "@/components/hobbyhub/navigation/ViewToggle"
import { useFiltersPanel } from "@/hooks/useFiltersPanel"
import { useSearchText } from "@/hooks/useSearchText"
import type { FiltersSheetField } from "@/lib/eventFilters"

import { useActivityOptions } from "@/features/activity/hooks/useActivityOptions"
import { EventFiltersBar } from "@/features/event/components/listing/EventFiltersBar"
import {
  EventFiltersPanel,
  isPanelOpen,
  panelFiltersButton,
} from "@/features/event/components/listing/EventFiltersPanel"
import {
  filtersFromSearch,
  nonEmpty,
  searchWithFilters,
  type EventFilterChange,
} from "@/features/event/lib/eventsSearch"
import type { ActivityLabel } from "@/features/group/components/GroupCard"
import { DiscoverGroups } from "@/features/group/components/listing/DiscoverGroups"

// Mapbox is large; the list does not wait for it.
const GroupsMap = lazy(() =>
  import("@/features/group/components/GroupsMap").then((module) => ({
    default: module.GroupsMap,
  })),
)

// A group has an activity and a place, no date, price or size; what it adds is
// how it takes people in, an event ahead and the order.
const GROUP_FILTER_FIELDS: FiltersSheetField[] = [
  "activity",
  "place",
  "approval",
  "upcomingEvent",
  "groupSort",
]

// The route file imports this one, so its `Route` is reached by its id instead.
const route = getRouteApi("/groups/")

// "Objevit" with its search and filters in the address. Its own component, so the
// activities for the filter panel are fetched only where the panel is.
export function DiscoverTab({
  viewerId,
  activityLabel,
  header,
  view,
  onViewChange,
}: {
  viewerId: string | null
  activityLabel: ActivityLabel
  header: ReactNode
  view: EventsView
  onViewChange: (view: EventsView) => void
}) {
  const { t } = useTranslation()
  const search = route.useSearch()
  const navigate = route.useNavigate()
  // The bar and the panel speak the event list's filters; the ones a group does not have stay empty.
  const { filters: eventFilters } = filtersFromSearch(search)
  // The radius is measured from the place picked in the filters (as on the event list, #261).
  const near = eventFilters.place
    ? {
        latitude: eventFilters.place.latitude,
        longitude: eventFilters.place.longitude,
        radiusKm: eventFilters.radiusKm,
      }
    : undefined
  const filters = {
    activityIds: eventFilters.activityIds,
    search: eventFilters.search,
    location: eventFilters.location,
    approvalMode: eventFilters.approvalMode || undefined,
    onlyWithUpcomingEvent: eventFilters.hasUpcomingEvent || undefined,
    near,
    sort: eventFilters.groupSort === "newest" ? undefined : eventFilters.groupSort,
  }
  // The field is what the user typed; the address follows after a pause.
  const [searchText, setSearchText] = useSearchText(
    filters.search,
    (next) =>
      void navigate({
        search: (previous) => ({ ...previous, q: nonEmpty(next) }),
        replace: true,
      }),
  )
  const activityOptions = useActivityOptions()
  const filtersPanel = useFiltersPanel()
  const onFiltersChange = (next: EventFilterChange) =>
    void navigate({ search: (previous) => searchWithFilters(previous, next) })

  return (
    <DiscoverGroups
      viewerId={viewerId}
      activityLabel={activityLabel}
      filters={filters}
      header={header}
      view={view}
      onViewChange={onViewChange}
      renderMap={(groups) => (
        <Suspense
          fallback={
            <div className="flex h-full min-h-72 items-center justify-center rounded-xl bg-muted">
              <Loader
                variant="player"
                label={t("groups.map.loading")}
              />
            </div>
          }
        >
          <GroupsMap
            groups={groups}
            className="size-full"
          />
        </Suspense>
      )}
      // On a large screen the filters are open beside the list (#224).
      filtersPanel={
        <EventFiltersPanel
          filters={eventFilters}
          onFiltersChange={onFiltersChange}
          panel={filtersPanel}
          fields={GROUP_FILTER_FIELDS}
          activityOptions={activityOptions.options}
          activitiesState={activityOptions.state}
          // The order is a field of its own, so the panel needs no note about it.
          sortNote=""
          // Scrolls on its own like the list; the padding keeps the focus rings in view.
          className="-mx-1 min-h-0 overflow-y-auto px-1"
        />
      }
      // The event list's search field and filter chips; groups have no dates.
      filtersBar={
        <EventFiltersBar
          filters={eventFilters}
          isRangeReversed={false}
          searchText={searchText}
          onSearchTextChange={setSearchText}
          onFiltersChange={onFiltersChange}
          onOpenFilters={panelFiltersButton(filtersPanel)}
          shouldShowChips={!isPanelOpen(filtersPanel)}
          activityOptions={activityOptions.options}
          activitiesState={activityOptions.state}
          fields={GROUP_FILTER_FIELDS}
          searchLabel={t("groups.list.searchLabel")}
          searchPlaceholder={t("groups.list.searchPlaceholder")}
          sortNote=""
        />
      }
      onClearFilters={() => {
        setSearchText("")
        void navigate({ search: {} })
      }}
    />
  )
}
