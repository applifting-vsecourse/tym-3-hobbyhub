import { useQueryClient } from "@tanstack/react-query"

import { WatchLimitError } from "@/features/event-interest/api/eventInterest"
import { useToggleFreeSpotWatch } from "@/features/event-interest/hooks/useToggleFreeSpotWatch"
import { eventKeys } from "@/features/event/api/eventKeys"
import { participationRequestKeys } from "@/features/participation-request/api/participationRequestKeys"

/**
 * "Hlídat volné místo" on the detail. A refused watch may mean a seat freed up
 * meanwhile; the page then shows the seats as they are, and the way to join.
 */
export function useFreeSpotWatching(eventId: string, userId: string) {
  const queryClient = useQueryClient()
  const toggle = useToggleFreeSpotWatch(userId, {
    onFailure: () => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      void queryClient.invalidateQueries({
        queryKey: participationRequestKeys.mine(eventId, userId),
      })
    },
  })

  // The page stays mounted on the way to a similar event; the refusal does not
  // belong there.
  const isAboutThisEvent = toggle.variables?.eventId === eventId

  return {
    setWatching: (shouldWatch: boolean) => toggle.mutate({ eventId, shouldWatch }),
    /** Watches this event in place of the given one. */
    watchInsteadOf: (insteadOf: string) => toggle.mutate({ eventId, shouldWatch: true, insteadOf }),
    /** Leaves it as it was, after `watchedElsewhere`. */
    dismissLimit: () => toggle.reset(),
    /** What the person watches already, when that kept them from watching this one too. */
    watchedElsewhere:
      isAboutThisEvent && toggle.error instanceof WatchLimitError ? toggle.error.watched : null,
  }
}
