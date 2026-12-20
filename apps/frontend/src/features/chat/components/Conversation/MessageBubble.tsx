import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import type { DirectMessage } from "@/features/chat/api/chatSchemas"
import { messageTime } from "@/features/chat/lib/messageTime"

/**
 * One message, as plain text: React escapes it, links are not brought to
 * life. Mine on the right in `primary` (my place), the friend's on the left.
 */
export function MessageBubble({ message, isMine }: { message: DirectMessage; isMine: boolean }) {
  const { t, i18n } = useTranslation()
  return (
    <li className={cn("flex flex-col gap-1", isMine ? "items-end" : "items-start")}>
      <p
        className={cn(
          "max-w-[85%] rounded-lg px-3 py-2 typo-body break-words whitespace-pre-wrap",
          isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        <span className="sr-only">
          {isMine ? t("chat.message.mine") : t("chat.message.theirs")}{" "}
        </span>
        {message.body}
      </p>
      <time
        dateTime={message.createdAt.toISOString()}
        className="px-1 typo-caption text-muted-foreground"
      >
        {messageTime(message.createdAt, i18n.language)}
      </time>
    </li>
  )
}
