import { useState, type ReactNode } from "react"
import { Share2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { missingCount } from "@/components/hobbyhub/capacity"
import { ShareEventSheet } from "@/components/hobbyhub/ShareEventSheet"
import { Button } from "@/components/ui/button"

import type { EventDetail } from "@/features/event/api/eventSchemas"
import { eventTime } from "@/features/event/lib/eventLabels"
import { eventUrl } from "@/features/event/lib/eventUrl"

type ShareEventActionProps = {
  readonly event: Pick<EventDetail, "id" | "title" | "startAt" | "takenCount" | "minParticipants">
  /** #301: the invite link of a private event; without it the link is the public page. */
  readonly invite?: string
  /** Opens the sheet; an icon button by default. */
  readonly trigger?: ReactNode
}

/** F-05.4: copy the link of an event, with a ready message for a chat. */
export function ShareEventAction({ event, invite, trigger }: ShareEventActionProps) {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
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
      onOpenChange={setIsOpen}
      message={message}
      url={eventUrl(event.id, invite)}
      note={invite ? t("events.inviteLink.shareNote") : undefined}
      description={
        missing > 0 ? t("events.share.descriptionMissing", { count: missing }) : undefined
      }
      trigger={
        trigger ?? (
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            aria-label={t("events.share.button")}
          >
            <Share2 aria-hidden />
          </Button>
        )
      }
    />
  )
}
