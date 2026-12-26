import { useRef, useState } from "react"
import { Reply, SmilePlus } from "lucide-react"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

import { MESSAGE_REACTIONS, type MessageReaction } from "@/features/chat/lib/messageReactions"

type MessageActionsProps = {
  isMine: boolean
  myReaction: string | null
  /** One person answers one message once. */
  hasMyReply: boolean
  onReact: (reaction: MessageReaction | null) => void
  onReply: () => void
}

/**
 * What one can do with a message: react, or answer it. One button beside the
 * message, so the keyboard stops there once. With a mouse it shows on hover
 * and keyboard focus (a click leaves the focus behind, which must not keep it
 * on show); on a phone, where nothing hovers, it is always there.
 */
export function MessageActions({
  isMine,
  myReaction,
  hasMyReply,
  onReact,
  onReply,
}: MessageActionsProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const isReplyingRef = useRef(false)

  return (
    <Popover
      // While it is open, the other messages do not answer the mouse with theirs.
      modal
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("chat.actions.open")}
          className="text-muted-foreground max-md:size-11 pointer-fine:opacity-0 pointer-fine:group-hover/message:opacity-100 pointer-fine:group-has-focus-visible/message:opacity-100 pointer-fine:data-[state=open]:opacity-100"
        >
          <SmilePlus aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align={isMine ? "end" : "start"}
        aria-label={t("chat.actions.open")}
        className="flex w-auto flex-col gap-1 p-2"
        onCloseAutoFocus={(event) => {
          // Answering moves the focus to the field, not back to the button.
          if (isReplyingRef.current) event.preventDefault()
          isReplyingRef.current = false
        }}
      >
        <div
          role="group"
          aria-label={t("chat.actions.react")}
          className="flex gap-1"
        >
          {MESSAGE_REACTIONS.map(({ key, emoji }) => {
            const isChosen = key === myReaction
            return (
              <Button
                key={key}
                type="button"
                variant="ghost"
                size="icon"
                aria-pressed={isChosen}
                aria-label={t(`chat.reactions.${key}`)}
                title={t(`chat.reactions.${key}`)}
                className="aria-pressed:bg-accent"
                onClick={() => {
                  onReact(isChosen ? null : key)
                  setIsOpen(false)
                }}
              >
                <span
                  aria-hidden
                  className="typo-h2"
                >
                  {emoji}
                </span>
              </Button>
            )
          })}
        </div>
        <Button
          type="button"
          variant="ghost"
          className="justify-start"
          disabled={hasMyReply}
          onClick={() => {
            isReplyingRef.current = true
            // Closed first, in this very tap: while open, the popover keeps the
            // focus inside, and the answer moves it to the field (for iOS's
            // keyboard it must happen in the tap itself).
            flushSync(() => setIsOpen(false))
            onReply()
          }}
        >
          <Reply aria-hidden />
          {hasMyReply ? t("chat.actions.replied") : t("chat.actions.reply")}
        </Button>
      </PopoverContent>
    </Popover>
  )
}
