import { useMutation } from "@tanstack/react-query"

import { goTo } from "@/lib/redirect"

import { startToppingCheckout } from "@/features/event-topping/api/eventToppingRequests"

/**
 * #299, ADR-0037: starts paying for one more topping and leaves for the
 * gateway's page, which brings the user back to the event.
 */
export function useStartToppingCheckout(eventId: string) {
  return useMutation({
    mutationFn: () => startToppingCheckout(eventId),
    onSuccess: ({ redirectUrl }) => goTo(redirectUrl),
  })
}
