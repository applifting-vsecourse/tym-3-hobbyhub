import type { ReactNode } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { isRefusedFor } from "@/lib/apiError"

import { messagesQueryOptions } from "@/features/chat/api/chatQueryOptions"
import { ConversationHeader } from "@/features/chat/components/Conversation/ConversationHeader"
import { MessageComposer } from "@/features/chat/components/Conversation/MessageComposer"
import { MessageList } from "@/features/chat/components/Conversation/MessageList"
import { useMarkConversationRead } from "@/features/chat/hooks/useMarkConversationRead"
import type { RenderLinkPreview } from "@/features/chat/lib/messageParts"

type ConversationProps = {
  friendId: string
  /** The way back to the overview; the wrapper decides what it is. */
  back: ReactNode
  /** Leaving for another page from inside (the friend's profile) closes the panel. */
  onLeave?: () => void
  /** The preview of a link to an event or a group, under the message. */
  renderLinkPreview?: RenderLinkPreview
}

/**
 * One conversation: whom, the messages and the field to write in. The same
 * in the panel on a computer and on the page on a phone; it fills the height
 * its wrapper gives it. While it is on screen, the friend's messages are read.
 */
export function Conversation({ friendId, back, onLeave, renderLinkPreview }: ConversationProps) {
  const { t } = useTranslation()
  const query = useInfiniteQuery({ ...messagesQueryOptions(friendId), retry: false })
  // Not friends (any more) answers like a conversation that never was, and
  // that outranks what was loaded before: a failed reload keeps the old data.
  const isGone = isRefusedFor(query.error, "NOT_FOUND")
  const data = isGone ? undefined : query.data
  const friend = data?.pages[0]?.friend
  const newestFromFriend =
    data?.pages.flatMap((page) => page.items).find((message) => message.senderId === friendId)
      ?.id ?? null
  useMarkConversationRead(friendId, newestFromFriend)

  let content: ReactNode
  if (query.isPending) {
    content = (
      <div className="flex flex-1 items-center justify-center">
        <Loader
          variant="ball"
          label={t("chat.conversation.loading")}
        />
      </div>
    )
  } else if (isGone) {
    content = (
      <p className="p-4 typo-body text-muted-foreground">{t("chat.conversation.unavailable")}</p>
    )
  } else if (query.isError && !query.data) {
    content = (
      <div className="p-3">
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("chat.conversation.error")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("chat.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  } else {
    content = (
      <>
        <MessageList
          friendId={friendId}
          friendName={friend?.name ?? ""}
          query={query}
          renderLinkPreview={renderLinkPreview}
        />
        <MessageComposer
          key={friendId}
          friendId={friendId}
          friendName={friend?.name ?? ""}
        />
      </>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ConversationHeader
        friend={friend}
        back={back}
        onLeave={onLeave}
      />
      {content}
    </div>
  )
}
