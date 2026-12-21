import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { env } from "@/config/env"

import { chatKeys } from "@/features/chat/api/chatKeys"
import { chatMessageEventSchema, chatReadEventSchema } from "@/features/chat/api/chatSchemas"
import { addMessageToCache, replaceMessageInCache } from "@/features/chat/lib/chatCache"

/**
 * ADR-0049: listens to the server's event stream while someone is signed in,
 * so a message shows in an open conversation and in the unread count within
 * moments. An event is only a nudge: the counts and the overview are loaded
 * again through the API, where the rules of who sees what hold.
 */
export function useChatEvents(isEnabled: boolean) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!isEnabled || typeof EventSource === "undefined") return
    const source = new EventSource(`${env.VITE_API_URL}/conversations/events`, {
      withCredentials: true,
    })
    const refreshCounts = () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount() })
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations() })
    }
    let hasOpened = false

    const onMessage = (event: MessageEvent<string>) => {
      const parsed = chatMessageEventSchema.safeParse(JSON.parse(event.data))
      if (!parsed.success) return
      addMessageToCache(queryClient, parsed.data.friendId, parsed.data.message)
      refreshCounts()
    }
    // A reaction: nothing new to read, so the counts stay.
    const onMessageChanged = (event: MessageEvent<string>) => {
      const parsed = chatMessageEventSchema.safeParse(JSON.parse(event.data))
      if (parsed.success) {
        replaceMessageInCache(queryClient, parsed.data.friendId, parsed.data.message)
      }
    }
    const onRead = (event: MessageEvent<string>) => {
      if (chatReadEventSchema.safeParse(JSON.parse(event.data)).success) refreshCounts()
    }
    // The browser reconnects by itself after a drop; whatever came meanwhile
    // is loaded then. The first opening needs nothing: the queries just loaded.
    const onOpen = () => {
      if (hasOpened) void queryClient.invalidateQueries({ queryKey: chatKeys.all() })
      hasOpened = true
    }

    source.addEventListener("message", onMessage)
    source.addEventListener("message-changed", onMessageChanged)
    source.addEventListener("read", onRead)
    source.addEventListener("open", onOpen)
    return () => source.close()
  }, [isEnabled, queryClient])
}
