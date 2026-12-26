import { useEffect, useRef } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { chatKeys } from "@/features/chat/api/chatKeys"
import { markConversationRead } from "@/features/chat/api/chatRequests"

/**
 * While a conversation is on screen, the friend's messages in it are read:
 * when it opens, and again whenever a newer one of theirs arrives. On screen
 * means the window is seen too: in a tab in the background the message stays
 * unread, since the unread count is the only thing that says it came, and is
 * read once the person looks.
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

  const readUpToRef = useRef<string | null>(null)
  useEffect(() => {
    if (!newestFromFriendId) return
    const readIfSeen = () => {
      if (document.visibilityState !== "visible") return
      if (readUpToRef.current === newestFromFriendId) return
      readUpToRef.current = newestFromFriendId
      mutate()
    }
    readIfSeen()
    document.addEventListener("visibilitychange", readIfSeen)
    return () => document.removeEventListener("visibilitychange", readIfSeen)
  }, [newestFromFriendId, mutate])
}
