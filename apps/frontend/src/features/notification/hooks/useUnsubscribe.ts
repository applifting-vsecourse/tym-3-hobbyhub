import { useMutation, useQueryClient } from "@tanstack/react-query"

import { unsubscribe } from "@/features/notification/api/emailSettings"
import { notificationKeys } from "@/features/notification/api/notificationKeys"

export function useUnsubscribe() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: unsubscribe,
    // The link may be of the very person who is signed in here.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.emailSettings() }),
  })
}
