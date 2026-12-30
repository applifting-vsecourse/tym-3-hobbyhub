import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventMessageKeys } from "@/features/event-message/api/eventMessageKeys"
import { sendEventMessage } from "@/features/event-message/api/eventMessageRequests"

/**
 * Sends a message to the participants. Sent or refused, how many are
 * left and whom it may reach have changed: the state is loaded again.
 */
export function useSendEventMessage(eventId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: sendEventMessage,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: eventMessageKeys.state(eventId) }),
        queryClient.invalidateQueries({ queryKey: eventMessageKeys.board(eventId) }),
      ]),
  })
}
