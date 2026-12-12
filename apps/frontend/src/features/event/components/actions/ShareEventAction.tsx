import { useState } from "react"
import { Share2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import {
  EventShareSheet,
  type SharedEvent,
} from "@/features/event/components/actions/EventShareSheet"

/** F-05.4: copy the public link of an event, with a ready message for a chat. */
export function ShareEventAction({ event }: { readonly event: SharedEvent }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <EventShareSheet
      event={event}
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
