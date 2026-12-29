import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { activityName } from "@/features/activity/activityName"
import { useSession } from "@/features/auth/hooks/useSession"
import type { AppLink } from "@/features/chat/lib/messageParts"
import { EventLinkPreview } from "@/features/event/components/EventLinkPreview"
import { GroupLinkPreview } from "@/features/group/components/GroupLinkPreview"

/**
 * ADR-0050: the preview of a link in a message. Here, because the chat may
 * not import the features of events and groups; the panel and the page of a
 * conversation both hand it in.
 */
export function ChatLinkPreview({ link, fallback }: { link: AppLink; fallback?: ReactNode }) {
  const { t } = useTranslation()
  const { user } = useSession()

  return link.kind === "event" ? (
    <EventLinkPreview
      eventId={link.id}
      viewerId={user?.id ?? null}
      invite={link.invite}
      fallback={fallback}
      activityLabel={(activity) => activityName(t, activity)}
    />
  ) : (
    <GroupLinkPreview
      groupId={link.id}
      invite={link.invite}
      fallback={fallback}
      activityLabel={(activity) => activityName(t, activity)}
    />
  )
}
