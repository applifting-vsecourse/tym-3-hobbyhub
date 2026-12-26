import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { chatKeys } from "@/features/chat/api/chatKeys"
import {
  conversationPageSchema,
  directMessagePageSchema,
  unreadCountSchema,
} from "@/features/chat/api/chatSchemas"

/**
 * A backstop: the event stream brings the count at once, this only covers a
 * stream that is down. The client refetches on focus too.
 */
export const CHAT_UNREAD_REFETCH_MS = 60_000

export const unreadMessagesQueryOptions = () =>
  queryOptions({
    queryKey: chatKeys.unreadCount(),
    queryFn: async () =>
      unreadCountSchema.parse(await api.get("conversations/unread-count").json()),
    refetchInterval: CHAT_UNREAD_REFETCH_MS,
  })

/** The conversations with friends, the latest message first, 20 at a time. */
export const conversationsQueryOptions = () =>
  infiniteQueryOptions({
    queryKey: chatKeys.conversations(),
    queryFn: async ({ pageParam }) =>
      conversationPageSchema.parse(
        await api.get("conversations", { searchParams: { offset: String(pageParam) } }).json(),
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
  })

/**
 * One conversation, newest first; each next page is older. A friendship that
 * ended answers 404 like a conversation that never was.
 */
export const messagesQueryOptions = (friendId: string) =>
  infiniteQueryOptions({
    queryKey: chatKeys.messages(friendId),
    queryFn: async ({ pageParam }) =>
      directMessagePageSchema.parse(
        await api
          .get(`conversations/${friendId}/messages`, {
            searchParams: pageParam ? { before: pageParam } : {},
          })
          .json(),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  })
