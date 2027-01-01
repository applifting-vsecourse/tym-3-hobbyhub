import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { InterestedEvent } from "@/features/event/api/myEventsSchemas"
import {
  BADGES,
  shownApplicationOf,
} from "@/features/event/components/my-events/MyEventsOverview/badges"

/**
 * Over or called off: just that. Still on: the person's own application, if
 * they have one. How many seats are free, or that the event runs, is said by
 * the words beside the seats.
 */
export function InterestedBadge({ event }: { event: InterestedEvent }) {
  const { t } = useTranslation()

  if (event.state === "CANCELLED") {
    return <StatusBadge status="rejected">{t("myEvents.interested.state.CANCELLED")}</StatusBadge>
  }
  if (event.state === "PAST") {
    return <StatusBadge status="neutral">{t("myEvents.interested.state.PAST")}</StatusBadge>
  }
  const application = shownApplicationOf(event)
  return application ? (
    <StatusBadge status={BADGES[application]}>{t(`myEvents.status.${application}`)}</StatusBadge>
  ) : null
}
