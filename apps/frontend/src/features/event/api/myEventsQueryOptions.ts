import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { myEventsKeys } from "@/lib/my-events-keys"

import { type EventListFilters } from "@/features/event/api/eventKeys"
import { filterSearchParams, NO_FILTERS } from "@/features/event/api/eventsQueryOptions"
import {
  freeLimitsSchema,
  hostedEventsPageSchema,
  interestedEventsPageSchema,
  myApplicationsPageSchema,
} from "@/features/event/api/myEventsSchemas"

const MY_EVENTS_PAGE_SIZE = 20

// The overview is kept for a minute. Sending, withdrawing and deciding requests
// and creating, editing or cancelling events invalidate it, so it still shows
// the change at once.
const MY_EVENTS_STALE_TIME = 60_000

// The overview is sorted by the server (what is still on first), never by distance.
type MyEventsFilters = Omit<EventListFilters, "near">

/** The organizer's own events can be narrowed to the private ones. */
type MyHostedEventsFilters = MyEventsFilters & { onlyPrivate?: boolean }

// Offset paging, like the event list, and the same filter. The
// applications page says where the next one starts, because the server may
// skip a row it cannot show; the hosted list drops nothing, so its next page
// starts after the rows it has.
export const myApplicationsQueryOptions = (userId: string, filters: MyEventsFilters = NO_FILTERS) =>
  infiniteQueryOptions({
    queryKey: myEventsKeys.applications(userId, filters),
    staleTime: MY_EVENTS_STALE_TIME,
    queryFn: async ({ pageParam }) =>
      myApplicationsPageSchema.parse(
        await api
          .get("my-events/applications", {
            searchParams: filterSearchParams(filters, MY_EVENTS_PAGE_SIZE, pageParam),
          })
          .json(),
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
  })

export const myHostedEventsQueryOptions = (
  userId: string,
  filters: MyHostedEventsFilters = NO_FILTERS,
) =>
  infiniteQueryOptions({
    queryKey: myEventsKeys.hosted(userId, filters),
    staleTime: MY_EVENTS_STALE_TIME,
    queryFn: async ({ pageParam }) => {
      const searchParams = filterSearchParams(filters, MY_EVENTS_PAGE_SIZE, pageParam)
      if (filters.onlyPrivate) searchParams.set("onlyPrivate", "true")
      return hostedEventsPageSchema.parse(
        await api.get("my-events/hosted", { searchParams }).json(),
      )
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, lastPageParam) => {
      const next = lastPageParam + lastPage.items.length
      return next < lastPage.total && lastPage.items.length > 0 ? next : undefined
    },
  })

// The "Zajímá mě" list pages like the hosted one: it drops nothing, so
// its next page starts after the rows it has.
export const myInterestedEventsQueryOptions = (
  userId: string,
  filters: MyEventsFilters = NO_FILTERS,
) =>
  infiniteQueryOptions({
    queryKey: myEventsKeys.interested(userId, filters),
    staleTime: MY_EVENTS_STALE_TIME,
    queryFn: async ({ pageParam }) =>
      interestedEventsPageSchema.parse(
        await api
          .get("my-events/interested", {
            searchParams: filterSearchParams(filters, MY_EVENTS_PAGE_SIZE, pageParam),
          })
          .json(),
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, lastPageParam) => {
      const next = lastPageParam + lastPage.items.length
      return next < lastPage.total && lastPage.items.length > 0 ? next : undefined
    },
  })

/** Counts what the limits do, whatever the filter of the lists says. */
export const freeLimitsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: myEventsKeys.freeLimits(userId),
    staleTime: MY_EVENTS_STALE_TIME,
    queryFn: async () => freeLimitsSchema.parse(await api.get("my-events/free-limits").json()),
  })
