import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventsRootKey } from "@/lib/friend-requests"
import { landingKeys } from "@/lib/landing-keys"
import { myEventsKeys } from "@/lib/my-events-keys"

import { eventToppingKeys } from "@/features/event-topping/api/eventToppingKeys"
import { topEvent } from "@/features/event-topping/api/eventToppingRequests"

/**
 * #298: tops the event. Every list may now put it first and mark it as paid
 * promotion, so the events, the landing rows, Moje akce and the toppings
 * refresh.
 */
export function useTopEvent(eventId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => topEvent(eventId),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: eventsRootKey }),
        queryClient.invalidateQueries({ queryKey: landingKeys.all() }),
        queryClient.invalidateQueries({ queryKey: myEventsKeys.all() }),
        queryClient.invalidateQueries({ queryKey: eventToppingKeys.all() }),
      ]),
  })
}
