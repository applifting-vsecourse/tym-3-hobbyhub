import type { InfiniteData, QueryClient } from "@tanstack/react-query"

import { chatKeys } from "@/features/chat/api/chatKeys"
import type { DirectMessage, DirectMessagePage } from "@/features/chat/api/chatSchemas"

/**
 * Puts a message at the newest end of a loaded conversation, once: the
 * sender's own reply and the event stream both bring it. A conversation not
 * loaded is left alone; it loads with the message when it opens.
 */
export function addMessageToCache(
  queryClient: QueryClient,
  friendId: string,
  message: DirectMessage,
): void {
  queryClient.setQueryData<InfiniteData<DirectMessagePage, string | null>>(
    chatKeys.messages(friendId),
    (data) => {
      if (!data || data.pages.length === 0) return data
      if (data.pages.some((page) => page.items.some((item) => item.id === message.id))) return data
      const [newest, ...older] = data.pages
      return { ...data, pages: [{ ...newest!, items: [message, ...newest!.items] }, ...older] }
    },
  )
}

/** Puts the message as it is now in the place of the loaded one: its reactions changed. */
export function replaceMessageInCache(
  queryClient: QueryClient,
  friendId: string,
  message: DirectMessage,
): void {
  queryClient.setQueryData<InfiniteData<DirectMessagePage, string | null>>(
    chatKeys.messages(friendId),
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((item) => (item.id === message.id ? message : item)),
        })),
      },
  )
}
