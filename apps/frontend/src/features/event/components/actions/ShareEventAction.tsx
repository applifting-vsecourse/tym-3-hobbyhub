import { useState } from "react"
import { Share2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { EventDetail } from "@/features/event/api/eventSchemas"
import {
  EventShareSheet,
  type SharedEvent,
} from "@/features/event/components/actions/EventShareSheet"

/** Copy the link of an event's page, with a ready message for a chat. */
export function ShareEventAction({
  event,
}: {
  readonly event: SharedEvent & Pick<EventDetail, "visibility">
}) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <EventShareSheet
      event={event}
      isGroupOnly={event.visibility === "GROUP_ONLY"}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button
          variant="outline"
          size="icon"
          className="rounded-full"
          aria-label={t("events.share.button")}
        >
          <Share2 aria-hidden />
        </Button>
      }
    />
  )
}
