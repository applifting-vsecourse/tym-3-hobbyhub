import { useTranslation } from "react-i18next"

import type { DirectMessage } from "@/features/chat/api/chatSchemas"
import { reactionsByKind } from "@/features/chat/lib/messageReactions"

type MessageReactionsProps = {
  reactions: DirectMessage["reactions"]
  friendId: string
  friendName: string
}

/** The reactions to a message, one pill per kind; who reacted is said in words. */
export function MessageReactions({ reactions, friendId, friendName }: MessageReactionsProps) {
  const { t } = useTranslation()
  const kinds = reactionsByKind(reactions)
  if (kinds.length === 0) return null

  return (
    <ul
      aria-label={t("chat.message.reactions")}
      className="flex gap-1"
    >
      {kinds.map(({ key, emoji, userIds }) => {
        const who = userIds.map((id) => (id === friendId ? friendName : t("chat.message.you")))
        const label = t("chat.message.reaction", {
          reaction: t(`chat.reactions.${key}`),
          who: who.join(", "),
        })
        return (
          <li
            key={key}
            title={label}
            // `relative` keeps the `sr-only` label inside the scrolling messages.
            className="relative flex items-center gap-1 rounded-full border border-border bg-background px-2 py-1 typo-caption text-foreground"
          >
            <span aria-hidden>{emoji}</span>
            {userIds.length > 1 ? <span aria-hidden>{userIds.length}</span> : null}
            <span className="sr-only">{label}</span>
          </li>
        )
      })}
    </ul>
  )
}
