import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventsRootKey } from "@/lib/friend-requests"
import { landingKeys } from "@/lib/landing-keys"
import { myEventsKeys } from "@/lib/my-events-keys"

import { promotionKeys } from "@/features/promotion/api/promotionKeys"
import { promoteEvent } from "@/features/promotion/api/promotionRequests"

/**
 * #298: tops the event. Every list may now put it first and every card says
 * "Propagováno", so the events, the landing rows, Moje akce and the
 * promotions refresh.
 */
export function usePromoteEvent(eventId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => promoteEvent(eventId),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: eventsRootKey }),
        queryClient.invalidateQueries({ queryKey: landingKeys.all() }),
        queryClient.invalidateQueries({ queryKey: myEventsKeys.all() }),
        queryClient.invalidateQueries({ queryKey: promotionKeys.all() }),
      ]),
  })
}
