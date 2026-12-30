import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { errorText } from "@/lib/apiError"

import { setBoardReaction } from "@/features/event-message/api/boardRequests"
import type { BoardReaction } from "@/features/event-message/api/boardSchemas"
import { useBoardMutation } from "@/features/event-message/hooks/useBoardMutation"

type ReactionBarProps = {
  eventId: string
  messageId: string
  reactions: BoardReaction[]
  isOpen: boolean
}

export function ReactionBar({ eventId, messageId, reactions, isOpen }: ReactionBarProps) {
  const { t } = useTranslation()
  const react = useBoardMutation(eventId, (reaction: { emoji: string; isOn: boolean }) =>
    setBoardReaction(eventId, messageId, reaction),
  )
  // Over, only what was given is shown.
  const shown = isOpen ? reactions : reactions.filter((reaction) => reaction.count > 0)

  if (shown.length === 0) return null
  return (
    <div
      role="group"
      aria-label={t("eventMessage.board.reactions")}
      className="flex flex-wrap gap-1"
    >
      {shown.map((reaction) => (
        <Button
          key={reaction.emoji}
          type="button"
          variant={reaction.isMine ? "secondary" : "ghost"}
          className="h-11 min-w-11 px-2 tabular-nums"
          aria-label={[reaction.emoji, reaction.count || ""].join(" ").trim()}
          aria-pressed={reaction.isMine}
          disabled={!isOpen}
          // Not `disabled` while saving: that would drop the keyboard focus.
          aria-disabled={react.isPending || undefined}
          onClick={() =>
            react.isPending
              ? undefined
              : react.mutate(
                  { emoji: reaction.emoji, isOn: !reaction.isMine },
                  {
                    onError: (error) =>
                      toast.error(errorText(t, error, "eventMessage.board.refused")),
                  },
                )
          }
        >
          <span>{reaction.emoji}</span>
          {reaction.count > 0 ? <span>{reaction.count}</span> : null}
        </Button>
      ))}
    </div>
  )
}
