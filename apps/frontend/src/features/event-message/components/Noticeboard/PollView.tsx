import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { errorText } from "@/lib/apiError"

import { voteInPoll } from "@/features/event-message/api/boardRequests"
import type { BoardPoll } from "@/features/event-message/api/boardSchemas"
import { useBoardMutation } from "@/features/event-message/hooks/useBoardMutation"

type PollViewProps = {
  eventId: string
  messageId: string
  poll: BoardPoll
  isOpen: boolean
}

/** A poll: numbers and the reader's own choice, never who chose what. */
export function PollView({ eventId, messageId, poll, isOpen }: PollViewProps) {
  const { t } = useTranslation()
  const vote = useBoardMutation(eventId, (optionId: string) =>
    voteInPoll(eventId, messageId, optionId),
  )

  return (
    <ul
      aria-label={t("eventMessage.board.poll")}
      className="flex flex-col gap-2"
    >
      {poll.options.map((option) => {
        const isMine = option.id === poll.myOptionId
        return (
          <li key={option.id}>
            <Button
              type="button"
              variant={isMine ? "secondary" : "outline"}
              className="h-auto min-h-11 w-full justify-between gap-3 py-2 text-left whitespace-normal"
              aria-pressed={isMine}
              disabled={!isOpen}
              // Not `disabled` while saving: that would drop the keyboard focus.
              aria-disabled={vote.isPending || undefined}
              onClick={() => {
                if (isMine || vote.isPending) return
                vote.mutate(option.id, {
                  onError: (error) =>
                    toast.error(errorText(t, error, "eventMessage.board.refused")),
                })
              }}
            >
              <span className="flex min-w-0 items-center gap-2 break-words">
                {isMine ? <Check aria-hidden /> : null}
                {option.label}
              </span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {t("eventMessage.board.votes", { count: option.count })}
              </span>
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
