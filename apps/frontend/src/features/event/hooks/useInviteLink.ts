import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventKeys } from "@/features/event/api/eventKeys"
import { disableInviteLink, renewInviteLink } from "@/features/event/api/inviteLink"

/** #301: make a new invite link, or turn it off. The page shows the latest state either way. */
export function useChangeInviteLink(eventId: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (change: "renew" | "disable") => {
      if (change === "renew") await renewInviteLink(eventId)
      else await disableInviteLink(eventId)
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: eventKeys.inviteLink(eventId, userId) }),
  })
}
