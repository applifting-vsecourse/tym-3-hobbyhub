import { useEffect } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"

import { myUpcomingEventsQueryOptions } from "@/features/event/api/myEventsQueryOptions"
import { splitNextEvent } from "@/features/event/lib/myEvents"
import { toPagedList } from "@/features/event/lib/pagedList"

/**
 * What is ahead of the person, the next event apart. It may stand behind a page
 * full of requests that still wait for an answer: the list counts as loading
 * until it is found or there is nowhere left to look.
 */
export function useUpcomingEvents(userId: string, now: Date) {
  const query = useInfiniteQuery(myUpcomingEventsQueryOptions(userId))
  const { isFetching, fetchNextPage } = query
  const list = toPagedList(query)
  // A page kept for a while may hold an event that has ended since.
  const ahead = list.items.filter(({ event }) => event.endAt > now)
  const { next, others } = splitNextEvent(ahead)
  const isLooking = !next && list.hasMore && !list.error

  useEffect(() => {
    if (isLooking && !isFetching) void fetchNextPage()
  }, [isLooking, isFetching, fetchNextPage])

  return {
    list: { ...list, isLoading: list.isLoading || isLooking },
    ahead,
    next,
    others: isLooking ? [] : others,
  }
}
