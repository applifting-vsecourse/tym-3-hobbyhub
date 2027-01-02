import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
} from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { myEventsKeys } from "@/lib/my-events-keys"

import {
  unwatchFreeSpot,
  watchFreeSpot,
  WatchLimitError,
  WatchRefusedError,
} from "@/features/event-interest/api/eventInterest"
import { eventInterestKeys } from "@/features/event-interest/api/eventInterestKeys"
import type { EventInterestState } from "@/features/event-interest/api/eventInterestSchemas"

export type FreeSpotWatchChange = {
  eventId: string
  shouldWatch: boolean
  /** The watched event given up for this one, when only one may be watched. */
  insteadOf?: string
}

/** Every event the change touches, with whether it is watched afterwards. */
const watchedAfter = ({ eventId, shouldWatch, insteadOf }: FreeSpotWatchChange) =>
  new Map([...(insteadOf ? [[insteadOf, false] as const] : []), [eventId, shouldWatch] as const])

/** What this hook reads of a page of the "Uložené" list; the event feature owns its schema. */
type InterestedPage = { items: { id: string; watchesFreeSpot: boolean }[] }

type Snapshot = {
  states: [QueryKey, EventInterestState][]
  lists: [QueryKey, InfiniteData<InterestedPage> | undefined][]
}

/**
 * Starts (`shouldWatch`) or stops watching a full event for a free seat,
 * on the detail and in the rows of "Uložené". The control flips at once, on
 * both; watching saves the event to the list too. A failure flips it back,
 * says so, and calls `onFailure`, where the page refreshes the event: a seat
 * may have freed up meanwhile, and then the way to join is what to show.
 * Watching too many without premium is no failure to excuse: it says nothing
 * and leaves the mutation in a `WatchLimitError`, for the page to offer a way.
 * Taps run one after another (the mutation scope), so a quick double tap ends
 * in the state of the last one.
 */
export function useToggleFreeSpotWatch(
  userId: string,
  { onFailure }: { onFailure?: (eventId: string) => void } = {},
) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  return useMutation({
    scope: { id: "free-spot-watch" },
    mutationFn: async ({ eventId, shouldWatch, insteadOf }: FreeSpotWatchChange): Promise<void> => {
      if (shouldWatch) await watchFreeSpot(eventId, insteadOf)
      else await unwatchFreeSpot(eventId)
    },
    onMutate: async (change): Promise<Snapshot> => {
      const changed = watchedAfter(change)
      await Promise.all([
        ...[...changed.keys()].map((id) =>
          queryClient.cancelQueries({ queryKey: eventInterestKeys.state(id, userId) }),
        ),
        queryClient.cancelQueries({ queryKey: myEventsKeys.savedAll() }),
      ])
      const snapshot: Snapshot = {
        states: [],
        lists: queryClient.getQueriesData<InfiniteData<InterestedPage>>({
          queryKey: myEventsKeys.savedAll(),
        }),
      }
      for (const [id, isWatching] of changed) {
        const stateKey = eventInterestKeys.state(id, userId)
        const state = queryClient.getQueryData<EventInterestState>(stateKey)
        if (!state) continue
        snapshot.states.push([stateKey, state])
        queryClient.setQueryData<EventInterestState>(stateKey, {
          ...state,
          isWatching,
          isSaved: isWatching || state.isSaved,
        })
      }
      queryClient.setQueriesData<InfiniteData<InterestedPage>>(
        { queryKey: myEventsKeys.savedAll() },
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.map((item) =>
                changed.has(item.id)
                  ? { ...item, watchesFreeSpot: changed.get(item.id) ?? false }
                  : item,
              ),
            })),
          },
      )
      return snapshot
    },
    onError: (error, { eventId, shouldWatch }, snapshot) => {
      for (const [queryKey, state] of snapshot?.states ?? []) {
        queryClient.setQueryData(queryKey, state)
      }
      for (const [queryKey, data] of snapshot?.lists ?? []) queryClient.setQueryData(queryKey, data)
      if (error instanceof WatchLimitError) return
      const isNowFree =
        error instanceof WatchRefusedError && error.violations.includes("EVENT_NOT_FULL")
      toast.error(
        t(
          isNowFree
            ? "interest.watch.nowFree"
            : shouldWatch
              ? "interest.watch.startError"
              : "interest.watch.stopError",
        ),
      )
      onFailure?.(eventId)
    },
    onSettled: (_data, _error, change) =>
      Promise.all([
        ...[...watchedAfter(change).keys()].map((id) =>
          queryClient.invalidateQueries({ queryKey: eventInterestKeys.state(id, userId) }),
        ),
        queryClient.invalidateQueries({ queryKey: myEventsKeys.savedAll() }),
        queryClient.invalidateQueries({ queryKey: myEventsKeys.freeLimitsAll() }),
        // A freed seat reminds only who watches for it.
        queryClient.invalidateQueries({ queryKey: myEventsKeys.remindersAll() }),
      ]),
  })
}
