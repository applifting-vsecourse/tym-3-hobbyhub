import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import type { DirectMessage } from "@/features/chat/api/chatSchemas"
import { MessageActions } from "@/features/chat/components/Conversation/MessageActions"
import { MessageReactions } from "@/features/chat/components/Conversation/MessageReactions"
import { MessageText } from "@/features/chat/components/Conversation/MessageText"
import {
  messageParts,
  messageSummary,
  partsBesidePreviews,
  previewLinksOf,
  type RenderLinkPreview,
} from "@/features/chat/lib/messageParts"
import type { MessageReaction } from "@/features/chat/lib/messageReactions"
import { messageTime } from "@/features/chat/lib/messageTime"

type MessageBubbleProps = {
  message: DirectMessage
  friendId: string
  friendName: string
  /** I answered this message already; it can be done once. */
  hasMyReply: boolean
  onReact: (reaction: MessageReaction | null) => void
  onReply: () => void
  renderLinkPreview?: RenderLinkPreview
}

/**
 * One message: mine on the right in `primary` (my place), the friend's on the
 * left. The message it answers is quoted inside. Previews of links to events
 * and groups stand for the links and sit under it; a message of nothing but a
 * link is only its preview. Then the reactions and the time.
 */
export function MessageBubble({
  message,
  friendId,
  friendName,
  hasMyReply,
  onReact,
  onReply,
  renderLinkPreview,
}: MessageBubbleProps) {
  const { t, i18n } = useTranslation()
  const isMine = message.senderId !== friendId
  const { replyTo } = message
  const parts = messageParts(message.body)
  const previews = renderLinkPreview ? previewLinksOf(parts) : []
  const text = partsBesidePreviews(parts, previews)
  const author = (
    <span className="sr-only">{isMine ? t("chat.message.mine") : t("chat.message.theirs")} </span>
  )

  const previewList =
    renderLinkPreview && previews.length > 0 ? (
      <div className="flex w-full max-w-[85%] min-w-0 flex-col gap-2">
        {previews.map((part) => (
          <div key={`${part.link.kind}/${part.link.id}`}>
            {renderLinkPreview(
              part.link,
              text.includes(part) ? null : <MessageText parts={[part]} />,
            )}
          </div>
        ))}
      </div>
    ) : null
  const bubble =
    replyTo || text.length > 0 ? (
      <div
        className={cn(
          "flex max-w-[85%] min-w-0 flex-col gap-1 rounded-lg px-3 py-2",
          isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        {replyTo ? (
          <blockquote className="border-l-2 border-current pl-2">
            <span className="block typo-caption">
              {t("chat.message.replyTo", {
                name: replyTo.senderId === friendId ? friendName : t("chat.message.you"),
              })}
            </span>
            <span className="line-clamp-2 typo-small wrap-anywhere">
              {messageSummary(t, replyTo.body)}
            </span>
          </blockquote>
        ) : null}
        {text.length > 0 ? (
          <p className="typo-body wrap-anywhere whitespace-pre-wrap">
            {author}
            <MessageText parts={text} />
          </p>
        ) : null}
      </div>
    ) : null

  return (
    // `relative` keeps the `sr-only` author inside the scrolling messages.
    <li
      className={cn(
        "group/message relative flex flex-col gap-1",
        isMine ? "items-end" : "items-start",
      )}
    >
      {text.length > 0 ? null : author}
      <div className={cn("flex w-full items-center gap-1", isMine && "flex-row-reverse")}>
        {bubble ?? previewList}
        <MessageActions
          isMine={isMine}
          myReaction={message.reactions.find(({ userId }) => userId !== friendId)?.reaction ?? null}
          hasMyReply={hasMyReply}
          onReact={onReact}
          onReply={onReply}
        />
      </div>
      {bubble ? previewList : null}
      <div className={cn("flex items-center gap-2 px-1", isMine && "flex-row-reverse")}>
        <time
          dateTime={message.createdAt.toISOString()}
          className="typo-caption text-muted-foreground"
        >
          {messageTime(message.createdAt, i18n.language)}
        </time>
        <MessageReactions
          reactions={message.reactions}
          friendId={friendId}
          friendName={friendName}
        />
      </div>
    </li>
  )
}
