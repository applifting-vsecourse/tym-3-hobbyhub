import { useId, useRef } from "react"

import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"

import { ChatLauncher } from "@/features/chat/components/ChatDock/ChatLauncher"
import { ChatPanel } from "@/features/chat/components/ChatDock/ChatPanel"
import { useChatEvents } from "@/features/chat/hooks/useChatEvents"
import { chatPanel, useChatPanel } from "@/features/chat/lib/chatPanel"

type ChatDockProps = {
  /** Signed in, and not in the administration. */
  isEnabled: boolean
  /** The messages page shows the same things; the button would only repeat it. */
  isOnMessagesPage: boolean
}

/**
 * ADR-0049: the messages above every page. It listens to the event stream
 * for the whole app (the counts on a phone's header too) and, on a computer,
 * holds the floating button and the panel. It sits in the root, above the
 * pages, so an open conversation and a half-written message stay when the
 * page changes.
 */
export function ChatDock({ isEnabled, isOnMessagesPage }: ChatDockProps) {
  useChatEvents(isEnabled)
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const { isOpen, friendId } = useChatPanel()
  const launcherRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  if (!isEnabled || !isDesktop || isOnMessagesPage) return null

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
