import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { env } from "@/config/env"

import { chatKeys } from "@/features/chat/api/chatKeys"
import { chatMessageEventSchema, chatReadEventSchema } from "@/features/chat/api/chatSchemas"
import { addMessageToCache, replaceMessageInCache } from "@/features/chat/lib/chatCache"

/** The first wait before connecting again after a refusal; it doubles up to the last. */
export const RECONNECT_FIRST_DELAY_MS = 1000
export const RECONNECT_MAX_DELAY_MS = 60_000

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
    const refreshCounts = () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount() })
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations() })
    }
    let source: EventSource | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let failedAttempts = 0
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
    // Whatever came while the stream was down is loaded once it is back. The
    // first opening needs nothing: the queries just loaded.
    const onOpen = () => {
      if (hasOpened) void queryClient.invalidateQueries({ queryKey: chatKeys.all() })
      hasOpened = true
      failedAttempts = 0
    }

    const connect = () => {
      const current = new EventSource(`${env.VITE_API_URL}/conversations/events`, {
        withCredentials: true,
      })
      source = current
      current.addEventListener("message", onMessage)
      current.addEventListener("message-changed", onMessageChanged)
      current.addEventListener("read", onRead)
      current.addEventListener("open", onOpen)
      // After a drop the browser tries again by itself and stays CONNECTING.
      // A refused attempt (a 502 while the backend restarts) closes the
      // stream for good, so a new one is opened, waiting longer each time.
      current.addEventListener("error", () => {
        if (current.readyState !== EventSource.CLOSED) return
        current.close()
        const delay = Math.min(
          RECONNECT_FIRST_DELAY_MS * 2 ** failedAttempts,
          RECONNECT_MAX_DELAY_MS,
        )
        failedAttempts += 1
        retryTimer = setTimeout(connect, delay)
      })
    }

    connect()
    return () => {
      clearTimeout(retryTimer)
      source?.close()
    }
  }, [isEnabled, queryClient])
}
