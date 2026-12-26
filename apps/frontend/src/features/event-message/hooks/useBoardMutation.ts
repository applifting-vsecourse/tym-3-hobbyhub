import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventMessageKeys } from "@/features/event-message/api/eventMessageKeys"

/**
 * A change to the noticeboard. Done or refused, the board is loaded again:
 * it shows the numbers as they are now.
 */
export function useBoardMutation<T>(eventId: string, change: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: change,
    onSettled: () => queryClient.invalidateQueries({ queryKey: eventMessageKeys.board(eventId) }),
  })
}
