import { useEffect, useId, useRef } from "react"

import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"

import { ChatLauncher } from "@/features/chat/components/ChatDock/ChatLauncher"
import { ChatPanel } from "@/features/chat/components/ChatDock/ChatPanel"
import { useChatEvents } from "@/features/chat/hooks/useChatEvents"
import { chatPanel, resetChatPanel, useChatPanel } from "@/features/chat/lib/chatPanel"
import type { RenderLinkPreview } from "@/features/chat/lib/messageParts"

type ChatDockProps = {
  /** Signed in, and not in the administration. */
  isEnabled: boolean
  /**
   * A page without the button: the messages page, which would only repeat it,
   * and the onboarding, where nothing leads away from the question.
   */
  isHidden: boolean
  /** Previews belong to the features of events and groups; the app hands them in. */
  renderLinkPreview?: RenderLinkPreview
}

/**
 * ADR-0049: the messages above every page. It listens to the event stream
 * for the whole app (the counts on a phone's header too) and, on a computer,
 * holds the floating button and the panel. It sits in the root, above the
 * pages, so an open conversation and a half-written message stay when the
 * page changes.
 */
export function ChatDock({ isEnabled, isHidden, renderLinkPreview }: ChatDockProps) {
  useChatEvents(isEnabled)
  useEffect(() => {
    if (!isEnabled) resetChatPanel()
  }, [isEnabled])
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const { isOpen, friendId } = useChatPanel()
  const launcherRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  if (!isEnabled || !isDesktop || isHidden) return null

  const close = () => {
    chatPanel.close()
    launcherRef.current?.focus()
  }

  return (
    <>
      {isOpen ? (
        <ChatPanel
          id={panelId}
          friendId={friendId}
          onClose={close}
          renderLinkPreview={renderLinkPreview}
        />
      ) : null}
      <ChatLauncher
        ref={launcherRef}
        isOpen={isOpen}
        panelId={panelId}
        onToggle={() => (isOpen ? close() : chatPanel.open())}
      />
    </>
  )
}
