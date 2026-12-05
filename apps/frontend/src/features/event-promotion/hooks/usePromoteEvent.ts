import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventPromotionKeys } from "@/features/event-promotion/api/eventPromotionKeys"
import { promoteEvent } from "@/features/event-promotion/api/eventPromotionRequests"

/**
 * #300: promotes the event. The limit is shared by all the organizer's events,
 * so every promotion state is out of date afterwards; after a refusal the
 * fresh one says why.
 */
export function usePromoteEvent(eventId: string, userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => promoteEvent(eventId),
    onSuccess: (state) =>
      queryClient.setQueryData(eventPromotionKeys.state(eventId, userId), state),
    onSettled: () => queryClient.invalidateQueries({ queryKey: eventPromotionKeys.all() }),
  })
}
