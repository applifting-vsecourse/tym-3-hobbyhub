import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { DirectMessagePage } from "@/features/chat/api/chatSchemas"
import { MessageBubble } from "@/features/chat/components/Conversation/MessageBubble"

type MessageListProps = {
  friendId: string
  friendName: string
  query: UseInfiniteQueryResult<InfiniteData<DirectMessagePage>>
}

/**
 * The messages, the newest at the bottom. The scroller is laid out from its
 * end (`flex-col-reverse` around one block), so it opens at the newest
 * message and stays there as new ones come, without measuring; older ones
 * load at its top.
 */
export function MessageList({ friendId, friendName, query }: MessageListProps) {
  const { t } = useTranslation()
  const messages = query.data?.pages.flatMap((page) => page.items) ?? []

  // Oldest first in the document, so a screen reader reads it in order.
  const oldestFirst = [...messages].reverse()

  return (
    <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
      <div className="flex flex-col gap-3 p-3">
        {query.hasNextPage ? (
          <div className="flex flex-col items-center gap-2">
            {query.isFetchNextPageError ? (
              <p
                role="alert"
                className="typo-small text-destructive"
              >
                {t("chat.conversation.olderError")}
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? t("chat.loadingMore") : t("chat.conversation.older")}
            </Button>
          </div>
        ) : null}
        {oldestFirst.length === 0 ? (
          <p className="py-6 text-center typo-small text-muted-foreground">
            {t("chat.conversation.empty", { name: friendName })}
          </p>
        ) : (
          <ol
            role="log"
            aria-label={t("chat.conversation.label", { name: friendName })}
            className="flex flex-col gap-3"
          >
            {oldestFirst.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                isMine={message.senderId !== friendId}
              />
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
