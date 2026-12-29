import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import ChatIcon from "@/assets/ui-icons/chat.svg?react"
import { Button } from "@/components/ui/button"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"

import { chatPanel } from "@/features/chat/lib/chatPanel"

type WriteMessageButtonProps = {
  friendId: string
  friendName: string
  /** `icon` in a row of the friends list, the full button on a profile. */
  variant?: "button" | "icon"
}

/**
 * "Napsat zprávu" to a friend: on a computer it opens the conversation in the
 * panel and the page stays; on a phone it goes to the conversation's page.
 * Only for a friend: the caller shows it where the relation says so.
 */
export function WriteMessageButton({
  friendId,
  friendName,
  variant = "button",
}: WriteMessageButtonProps) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const isIcon = variant === "icon"
  const label = isIcon ? t("chat.writeTo", { name: friendName }) : undefined
  const content = (
    <>
      <ChatIcon aria-hidden />
      {isIcon ? null : t("chat.write")}
    </>
  )
  const look = {
    variant: isIcon ? ("outline" as const) : ("default" as const),
    size: isIcon ? ("icon" as const) : ("default" as const),
    className: isIcon ? "relative md:size-9" : "w-full md:w-fit",
  }

  if (isDesktop) {
    return (
      <Button
        type="button"
        {...look}
        aria-label={label}
        onClick={() => chatPanel.open(friendId)}
      >
        {content}
      </Button>
    )
  }
  return (
    <Button
      asChild
      {...look}
    >
      <Link
        to="/messages/$friendId"
        params={{ friendId }}
        aria-label={label}
      >
        {content}
      </Link>
    </Button>
  )
}
