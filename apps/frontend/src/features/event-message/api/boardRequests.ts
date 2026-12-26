import { infiniteQueryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { boardPageSchema } from "@/features/event-message/api/boardSchemas"
import { eventMessageKeys } from "@/features/event-message/api/eventMessageKeys"

export const BOARD_PAGE_SIZE = 3

/** For the organizers and the people with a seat; to anyone else it does not exist. */
export const boardQueryOptions = (eventId: string, userId: string) =>
  infiniteQueryOptions({
    queryKey: [...eventMessageKeys.board(eventId), userId],
    queryFn: async ({ pageParam }) =>
      boardPageSchema.parse(
        await api
          .get(`events/${eventId}/board`, {
            searchParams: { limit: String(BOARD_PAGE_SIZE), offset: String(pageParam) },
          })
          .json(),
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.items.length, 0)
      return loaded < lastPage.total && lastPage.items.length > 0 ? loaded : undefined
    },
  })

const messagePath = (eventId: string, messageId: string) => `events/${eventId}/board/${messageId}`

export const editBoardMessage = (eventId: string, messageId: string, message: string) =>
  api.patch(messagePath(eventId, messageId), { json: { message } })

export const deleteBoardMessage = (eventId: string, messageId: string) =>
  api.delete(messagePath(eventId, messageId))

export const setBoardReaction = (
  eventId: string,
  messageId: string,
  reaction: { emoji: string; isOn: boolean },
) => api.put(`${messagePath(eventId, messageId)}/reaction`, { json: reaction })

export const voteInPoll = (eventId: string, messageId: string, optionId: string) =>
  api.put(`${messagePath(eventId, messageId)}/vote`, { json: { optionId } })
