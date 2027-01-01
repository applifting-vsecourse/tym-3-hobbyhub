import { useMutation, useQueryClient } from "@tanstack/react-query"

import { saveEmailSettings } from "@/features/notification/api/emailSettings"
import { notificationKeys } from "@/features/notification/api/notificationKeys"

export function useSaveEmailSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: saveEmailSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(notificationKeys.emailSettings(), settings)
    },
  })
}
