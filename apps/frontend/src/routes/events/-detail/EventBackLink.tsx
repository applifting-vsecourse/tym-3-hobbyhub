import type { ParseKeys } from "i18next"
import { useTranslation } from "react-i18next"

import { BackLink } from "@/components/BackLink"
import { eventOrigin, type EventList } from "@/lib/eventOrigin"

const LABELS = {
  "/events": "events.detail.back",
  "/my-events": "myEvents.back",
  "/my-events/history": "myEvents.history.back",
  "/my-events/saved": "myEvents.saved.back",
} as const satisfies Record<EventList, ParseKeys>

/** Back to the list the event was opened from, as it was left. */
export function EventBackLink() {
  const { t } = useTranslation()
  const { to, search } = eventOrigin()

  return (
    <BackLink
      to={to}
      search={search}
      label={t(LABELS[to])}
    />
  )
}
