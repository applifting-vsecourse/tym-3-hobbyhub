import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { cn } from "@/lib/utils"

import type { ConversationSummary } from "@/features/chat/api/chatSchemas"
import { UnreadBadge } from "@/features/chat/components/UnreadBadge"
import { messageSummary } from "@/features/chat/lib/messageParts"
import { messageTime } from "@/features/chat/lib/messageTime"

const rowClassName =
  "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"

type ConversationRowProps = {
  conversation: ConversationSummary
  /** In the panel the row opens the conversation in place; on a page it is a link. */
  onOpen?: (friendId: string) => void
}

/** A friend, the last message and when, and how many of theirs are unread. */
export function ConversationRow({ conversation, onOpen }: ConversationRowProps) {
  const { t, i18n } = useTranslation()
  const { friend, lastMessage, unreadCount } = conversation
  const isUnread = unreadCount > 0
  const lastText = messageSummary(t, lastMessage.body)

  const body = (
    <>
      <PersonAvatar
        name={friend.name}
        photo={friend.image}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate typo-title text-foreground">{friend.name}</span>
          <span className="shrink-0 typo-caption text-muted-foreground">
            {messageTime(lastMessage.createdAt, i18n.language)}
          </span>
        </span>
        <span className="flex items-center justify-between gap-3">
          <span
            className={cn(
              "truncate typo-small",
              isUnread ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {lastMessage.isMine ? t("chat.overview.mine", { text: lastText }) : lastText}
          </span>
          <UnreadBadge
            count={unreadCount}
            className="shrink-0"
          />
          {isUnread ? (
            <span className="sr-only">{t("chat.overview.unread", { count: unreadCount })}</span>
          ) : null}
        </span>
      </span>
    </>
  )

  if (onOpen) {
    return (
      <button
        type="button"
        className={rowClassName}
        onClick={() => onOpen(friend.id)}
      >
        {body}
      </button>
    )
  }
  return (
    <Link
      to="/messages/$friendId"
      params={{ friendId: friend.id }}
      className={rowClassName}
    >
      {body}
    </Link>
  )
}
