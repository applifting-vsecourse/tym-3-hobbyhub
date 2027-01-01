import { useMutation, useQueryClient } from "@tanstack/react-query"

import { goTo } from "@/lib/redirect"

import { eventPromotionKeys } from "@/features/event-promotion/api/eventPromotionKeys"
import { startPromotionCheckout } from "@/features/event-promotion/api/eventPromotionRequests"

/**
 * ADR-0043: starts paying for one more promotion and leaves for the
 * gateway's page, which brings the user back to the event. After a refusal the
 * fresh state says why.
 */
export function useStartPromotionCheckout(eventId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => startPromotionCheckout(eventId),
    onSuccess: ({ redirectUrl }) => goTo(redirectUrl),
    onError: () => queryClient.invalidateQueries({ queryKey: eventPromotionKeys.all() }),
  })
}
