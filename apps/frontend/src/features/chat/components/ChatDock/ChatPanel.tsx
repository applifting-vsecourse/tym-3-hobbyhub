import { useEffect, useRef } from "react"
import { ArrowLeft, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { Conversation } from "@/features/chat/components/Conversation"
import { ConversationList } from "@/features/chat/components/ConversationList"
import { chatPanel } from "@/features/chat/lib/chatPanel"
import type { RenderLinkPreview } from "@/features/chat/lib/messageParts"

type ChatPanelProps = {
  id: string
  friendId: string | null
  onClose: () => void
  /** `demo`: in its box on the design-system page, without taking the focus. */
  placement?: "window" | "demo"
  renderLinkPreview?: RenderLinkPreview
}

/**
 * The messages on a computer: a panel above the floating button, without a
 * scrim, so the page under it stays usable. The overview, and a conversation
 * in its place with a way back. Escape closes it.
 */
export function ChatPanel({
  id,
  friendId,
  onClose,
  placement = "window",
  renderLinkPreview,
}: ChatPanelProps) {
  const { t } = useTranslation()
  const panelRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // Opening moves the focus in, so the keyboard carries on in the panel.
  useEffect(() => {
    if (placement === "window") headingRef.current?.focus()
  }, [placement])

  // Escape from anywhere inside closes it; the page's own Escape is not stolen.
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.stopPropagation()
      onClose()
    }
    panel.addEventListener("keydown", onKeyDown)
    return () => panel.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  return (
    <section
      id={id}
      role="dialog"
      aria-modal="false"
      ref={panelRef}
      aria-labelledby={`${id}-title`}
      className={cn(
        placement === "window"
          ? "fixed right-6 bottom-chat-panel z-40 h-144 max-h-chat-panel"
          : "absolute right-0 bottom-18 h-112",
        "flex w-96 flex-col overflow-hidden rounded-xl border border-border bg-popover shadow-float",
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border py-2 pr-2 pl-4">
        <h2
          id={`${id}-title`}
          ref={headingRef}
          tabIndex={-1}
          className="typo-h3 text-foreground outline-none"
        >
          {t("chat.title")}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("chat.close")}
          onClick={onClose}
        >
          <X aria-hidden />
        </Button>
      </div>
      {friendId ? (
        <Conversation
          key={friendId}
          friendId={friendId}
          onLeave={onClose}
          renderLinkPreview={renderLinkPreview}
          back={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("chat.backToOverview")}
              onClick={() => chatPanel.showOverview()}
            >
              <ArrowLeft aria-hidden />
            </Button>
          }
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <ConversationList
            onOpen={(next) => chatPanel.open(next)}
            onLeave={onClose}
          />
        </div>
      )}
    </section>
  )
}
