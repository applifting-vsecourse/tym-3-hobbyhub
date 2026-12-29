import type { Ref } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import ChatIcon from "@/assets/ui-icons/chat.svg?react"
import { cn } from "@/lib/utils"

import { unreadMessagesQueryOptions } from "@/features/chat/api/chatQueryOptions"
import { UnreadBadge } from "@/features/chat/components/UnreadBadge"

type ChatLauncherProps = {
  ref?: Ref<HTMLButtonElement>
  isOpen: boolean
  panelId: string
  onToggle: () => void
  /** `demo`: in its box on the design-system page instead of the window's corner. */
  placement?: "window" | "demo"
}

/**
 * The floating messages button in the bottom right corner on a computer, with
 * the number of unread messages in its name and on its badge. Not `primary`:
 * the page keeps its one primary action.
 */
export function ChatLauncher({
  ref,
  isOpen,
  panelId,
  onToggle,
  placement = "window",
}: ChatLauncherProps) {
  const { t } = useTranslation()
  const count = useQuery(unreadMessagesQueryOptions()).data?.count ?? 0

  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={isOpen}
      aria-controls={panelId}
      aria-label={count > 0 ? t("chat.entryUnread", { count }) : t("chat.entry")}
      onClick={onToggle}
      className={cn(
        placement === "window"
          ? "fixed right-6 bottom-chat-launcher z-40"
          : "absolute right-0 bottom-0",
        "flex size-14 items-center justify-center rounded-full border border-border bg-popover text-foreground shadow-float transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
        isOpen && "bg-accent text-accent-foreground",
      )}
    >
      <ChatIcon
        aria-hidden
        className="size-6"
      />
      <UnreadBadge
        count={count}
        className="absolute -top-1 -right-1"
      />
    </button>
  )
}
