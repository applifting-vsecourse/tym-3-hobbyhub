import { useMutation, useQueryClient } from "@tanstack/react-query"

import { chatKeys } from "@/features/chat/api/chatKeys"
import { sendDirectMessage } from "@/features/chat/api/chatRequests"
import { addMessageToCache } from "@/features/chat/lib/chatCache"

/** Sends a message; it shows in the conversation at once and the overview moves. */
export function useSendDirectMessage(friendId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (message: { body: string; replyToId?: string }) =>
      sendDirectMessage({ friendId, ...message }),
    onSuccess: (message) => {
      addMessageToCache(queryClient, friendId, message)
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations() })
    },
  })
}
