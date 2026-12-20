import { useEffect } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { chatKeys } from "@/features/chat/api/chatKeys"
import { markConversationRead } from "@/features/chat/api/chatRequests"

/**
 * While a conversation is on screen, the friend's messages in it are read:
 * when it opens, and again whenever a newer one of theirs arrives.
 */
export function useMarkConversationRead(friendId: string, newestFromFriendId: string | null) {
  const queryClient = useQueryClient()
  const { mutate } = useMutation({
    mutationFn: () => markConversationRead(friendId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount() })
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations() })
    },
  })

  useEffect(() => {
    if (newestFromFriendId) mutate()
  }, [newestFromFriendId, mutate])
}
