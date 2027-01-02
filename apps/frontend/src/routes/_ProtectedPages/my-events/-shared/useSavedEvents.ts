import { useInfiniteQuery } from "@tanstack/react-query"

import { useRemoveFromInterestList } from "@/features/event-interest/hooks/useRemoveFromInterestList"
import { useToggleFreeSpotWatch } from "@/features/event-interest/hooks/useToggleFreeSpotWatch"
import { mySavedEventsQueryOptions } from "@/features/event/api/myEventsQueryOptions"
import type { SavedEvent } from "@/features/event/api/myEventsSchemas"
import { toPagedList } from "@/features/event/lib/pagedList"

/** The "Uložené" list with what its rows do, for the overview and the page of its own. */
export function useSavedEvents(userId: string) {
  const query = useInfiniteQuery(mySavedEventsQueryOptions(userId))
  // A removed row leaves at once; the toast offers it back.
  const removal = useRemoveFromInterestList()
  // The row switches the watching at once; a failure reloads the list.
  const toggleWatch = useToggleFreeSpotWatch(userId)
  const loaded = toPagedList(query)
  const items = loaded.items.filter((event) => !removal.hiddenIds.has(event.id))

  return {
    list: {
      ...loaded,
      items,
      total: Math.max(0, loaded.total - (loaded.items.length - items.length)),
    },
    /** The list has its first answer, or gave up on it. */
    isSettled: !query.isPending,
    toggleWatch,
    onRemove: (event: SavedEvent) => removal.remove(event.id),
    onToggleWatch: (event: SavedEvent, shouldWatch: boolean) =>
      toggleWatch.mutate({ eventId: event.id, shouldWatch }),
  }
}
