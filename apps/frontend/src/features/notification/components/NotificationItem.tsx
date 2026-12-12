import { useTranslation } from "react-i18next"

import { relativeTime } from "@/lib/relativeTime"
import { cn } from "@/lib/utils"

import type { Notification } from "@/features/notification/api/notificationSchemas"
import { FriendRequestActions } from "@/features/notification/components/NotificationItem/FriendRequestActions"
import { TargetLink } from "@/features/notification/components/NotificationItem/TargetLink"
import { UnreadDot } from "@/features/notification/components/NotificationItem/UnreadDot"
import { notificationTarget, notificationText } from "@/features/notification/lib/notificationText"

type NotificationItemProps = {
  notification: Notification
  /** Called on a click, before the link navigates: marks it read, closes the bell. */
  onOpen?: (notification: Notification) => void
  /** Injectable so "před 5 min" is stable in tests. */
  now?: Date
}

// The layout of every row, the friend request's one included (review #257),
// so the two never drift apart; a row that is a link adds its states.
const rowLayout = "flex w-full items-start gap-3 rounded-md px-3 py-2"
const rowClassName = cn(
  rowLayout,
  "text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
)

/** One row of the bell and of the page: the sentence, the organizer's words, when. */
export function NotificationItem({
  notification,
  onOpen,
  now = new Date(),
}: NotificationItemProps) {
  const { t, i18n } = useTranslation()
  const isUnread = notification.readAt === null
  const target = notificationTarget(notification)

  // The parts every row shares, the friend request's one included.
  const sentence = (
    <>
      {isUnread ? <span className="sr-only">{t("notifications.unread")} </span> : null}
      {notificationText(t, notification, { now, locale: i18n.language })}
    </>
  )
  const sentenceTone = isUnread ? "text-foreground" : "text-muted-foreground"
  const time = (
    <span className="typo-caption text-muted-foreground">
      {relativeTime(notification.createdAt, now, i18n.language, t("notifications.justNow"))}
    </span>
  )

  const body = (
    <>
      <UnreadDot isUnread={isUnread} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn("typo-body break-words", sentenceTone)}>{sentence}</span>
        {notification.message ? (
          <span className="typo-small break-words whitespace-pre-line text-muted-foreground">
            {t("notifications.message", { message: notification.message })}
          </span>
        ) : null}
        {notification.reason ? (
          <span className="typo-small break-words whitespace-pre-line text-muted-foreground">
            {t("notifications.reason", { reason: notification.reason })}
          </span>
        ) : null}
        {time}
      </span>
    </>
  )

  // #228: a friend request holds buttons, which cannot sit inside a link:
  // the sentence alone leads to the person, the buttons sit under it. Its
  // sender always exists: a deleted account takes the request and so the
  // notification with it.
  if (notification.type === "FRIEND_REQUEST" && notification.friendRequest && notification.actor) {
    return (
      <div className={rowLayout}>
        <UnreadDot isUnread={isUnread} />
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          {target ? (
            <TargetLink
              target={target}
              className={cn(
                "w-fit rounded-sm typo-body break-words underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring",
                sentenceTone,
              )}
              onClick={() => onOpen?.(notification)}
            >
              {sentence}
            </TargetLink>
          ) : null}
          <FriendRequestActions
            senderId={notification.actor.id}
            senderName={notification.actor.name}
            status={notification.friendRequest.status}
          />
          {time}
        </span>
      </div>
    )
  }

  if (!target) {
    return <div className={rowClassName}>{body}</div>
  }
  return (
    <TargetLink
      target={target}
      className={rowClassName}
      onClick={() => onOpen?.(notification)}
    >
      {body}
    </TargetLink>
  )
}
