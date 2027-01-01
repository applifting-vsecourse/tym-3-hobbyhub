import { useMutation, useQueryClient } from "@tanstack/react-query"

import { notificationKeys } from "@/features/notification/api/notificationKeys"
import {
  changeNotificationSetting,
  notificationSettingsQueryOptions,
  unsubscribe,
} from "@/features/notification/api/notificationSettings"

export function useChangeNotificationSetting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: changeNotificationSetting,
    onSuccess: (saved) =>
      queryClient.setQueryData(notificationSettingsQueryOptions().queryKey, (settings) =>
        settings?.map((setting) => (setting.type === saved.type ? saved : setting)),
      ),
  })
}

export function useUnsubscribe() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: unsubscribe,
    // The link may be of the very person who is signed in here.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.settings() }),
  })
}
