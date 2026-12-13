import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { missingCount } from "@/components/hobbyhub/seats/capacity"
import { ShareEventSheet } from "@/components/hobbyhub/ShareEventSheet"

import type { EventDetail } from "@/features/event/api/eventSchemas"
import { eventTime } from "@/features/event/lib/eventLabels"
import { eventUrl } from "@/features/event/lib/eventUrl"

export type SharedEvent = Pick<
  EventDetail,
  "id" | "title" | "startAt" | "takenCount" | "minParticipants"
>

type EventShareSheetProps = {
  readonly event: SharedEvent
  /** #301: the invite link of a private event; without it the link is the public page. */
  readonly invite?: string
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  readonly trigger?: ReactNode
}

/** The link of an event with a ready message for a chat; whoever opens it owns the state. */
export function EventShareSheet({
  event,
  invite,
  isOpen,
  onOpenChange,
  trigger,
}: EventShareSheetProps) {
  const { t, i18n } = useTranslation()
  const missing = missingCount({ taken: event.takenCount, min: event.minParticipants })
  // A date, not "zítra": the message is read in a chat long after it is pasted.
  const when = `${new Intl.DateTimeFormat(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(event.startAt)}, ${eventTime(event.startAt, i18n.language)}`
  const message = t(missing > 0 ? "events.share.messageMissing" : "events.share.message", {
    title: event.title,
    when,
    count: missing,
  })

  return (
    <ShareEventSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      message={message}
      url={eventUrl(event.id, invite)}
      note={invite ? t("events.inviteLink.shareNote") : undefined}
      description={
        missing > 0 ? t("events.share.descriptionMissing", { count: missing }) : undefined
      }
      trigger={trigger}
    />
  )
}
