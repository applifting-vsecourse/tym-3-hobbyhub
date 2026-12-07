import { useMutation } from "@tanstack/react-query"

import { goTo } from "@/lib/redirect"

import { startPromotionCheckout } from "@/features/event-promotion/api/eventPromotionRequests"

/**
 * #334, ADR-0043: starts paying for one more promotion and leaves for the
 * gateway's page, which brings the user back to the event.
 */
export function useStartPromotionCheckout(eventId: string) {
  return useMutation({
    mutationFn: () => startPromotionCheckout(eventId),
    onSuccess: ({ redirectUrl }) => goTo(redirectUrl),
  })
}
