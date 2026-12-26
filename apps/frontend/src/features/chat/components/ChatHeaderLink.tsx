import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import ChatIcon from "@/assets/ui-icons/chat.svg?react"
import { Button } from "@/components/ui/button"

import { unreadMessagesQueryOptions } from "@/features/chat/api/chatQueryOptions"
import { UnreadBadge } from "@/features/chat/components/UnreadBadge"

/**
 * The way into the messages on a phone: an icon in the header beside the
 * bell, with the number of unread messages. A computer has the floating
 * button instead (`ChatDock`), so this hides from `md`.
 */
export function ChatHeaderLink() {
  const { t } = useTranslation()
  const count = useQuery(unreadMessagesQueryOptions()).data?.count ?? 0

  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className="relative rounded-full md:hidden"
    >
      <Link
        to={ROUTES.messages}
        aria-label={count > 0 ? t("chat.entryUnread", { count }) : t("chat.entry")}
      >
        <ChatIcon
          aria-hidden
          className="size-5"
        />
        <UnreadBadge
          count={count}
          className="absolute top-1 right-1"
        />
      </Link>
    </Button>
  )
}
