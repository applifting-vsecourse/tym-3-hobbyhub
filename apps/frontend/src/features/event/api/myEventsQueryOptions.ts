import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { myEventsKeys } from "@/lib/my-events-keys"

import { type EventListFilters } from "@/features/event/api/eventKeys"
import { filterSearchParams } from "@/features/event/api/eventsQueryOptions"
import {
  freeLimitsSchema,
  pastEventsPageSchema,
  remindersSchema,
  savedEventsPageSchema,
  upcomingEventsPageSchema,
} from "@/features/event/api/myEventsSchemas"

const MY_EVENTS_PAGE_SIZE = 20

// The overview is kept for a minute. Sending, withdrawing and deciding requests
// and creating, editing or cancelling events invalidate it, so it still shows
// the change at once.
const MY_EVENTS_STALE_TIME = 60_000

// Offset paging, like the event list. The server says where the next page
// starts, because it may skip a row it cannot show.
const paging = {
  staleTime: MY_EVENTS_STALE_TIME,
  initialPageParam: 0,
  getNextPageParam: (lastPage: { nextOffset: number | null }) => lastPage.nextOffset ?? undefined,
}

const pageParams = (offset: number) => ({ limit: MY_EVENTS_PAGE_SIZE, offset })

export const myUpcomingEventsQueryOptions = (userId: string) =>
  infiniteQueryOptions({
    ...paging,
    queryKey: myEventsKeys.upcoming(userId),
    queryFn: async ({ pageParam }) =>
      upcomingEventsPageSchema.parse(
        await api.get("my-events/upcoming", { searchParams: pageParams(pageParam) }).json(),
      ),
  })

/** The history is sorted by time, never by distance, and narrowed by the side the person was on. */
export type MyHistoryFilters = Omit<EventListFilters, "near"> & {
  role?: "HOST" | "GUEST"
  onlyPrivate?: boolean
}

export const myHistoryQueryOptions = (userId: string, filters: MyHistoryFilters) =>
  infiniteQueryOptions({
    ...paging,
    queryKey: myEventsKeys.history(userId, filters),
    queryFn: async ({ pageParam }) => {
      const searchParams = filterSearchParams(filters, MY_EVENTS_PAGE_SIZE, pageParam)
      if (filters.role) searchParams.set("role", filters.role)
      if (filters.onlyPrivate) searchParams.set("onlyPrivate", "true")
      return pastEventsPageSchema.parse(await api.get("my-events/history", { searchParams }).json())
    },
  })

export const mySavedEventsQueryOptions = (userId: string) =>
  infiniteQueryOptions({
    ...paging,
    queryKey: myEventsKeys.saved(userId),
    queryFn: async ({ pageParam }) =>
      savedEventsPageSchema.parse(
        await api.get("my-events/saved", { searchParams: pageParams(pageParam) }).json(),
      ),
  })

/** What waits for the person, over all their events. */
export const myRemindersQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: myEventsKeys.reminders(userId),
    staleTime: MY_EVENTS_STALE_TIME,
    queryFn: async () => remindersSchema.parse(await api.get("my-events/reminders").json()).items,
  })

/** Counts what the limits do, whatever the filter of the lists says. */
export const freeLimitsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: myEventsKeys.freeLimits(userId),
    staleTime: MY_EVENTS_STALE_TIME,
    queryFn: async () => freeLimitsSchema.parse(await api.get("my-events/free-limits").json()),
  })
