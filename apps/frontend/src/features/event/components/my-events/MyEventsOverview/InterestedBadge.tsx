import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { InterestedEvent } from "@/features/event/api/myEventsSchemas"
import { BADGES } from "@/features/event/components/my-events/MyEventsOverview/badges"

/**
 * The states of one's own application that a saved event's row shows instead
 * of the seats: the event stays on "Zajímá mě" once the person applies, so the
 * row has to say they did. Someone who signed off may ask again, so they see
 * the seats.
 */
const SHOWN_APPLICATIONS = ["APPROVED", "SUBSTITUTE", "PENDING", "REJECTED"] as const

export function InterestedBadge({ event, now }: { event: InterestedEvent; now: Date }) {
  const { t } = useTranslation()

  if (event.state === "CANCELLED") {
    return <StatusBadge status="rejected">{t("myEvents.interested.state.CANCELLED")}</StatusBadge>
  }
  if (event.state === "PAST") {
    return <StatusBadge status="neutral">{t("myEvents.interested.state.PAST")}</StatusBadge>
  }
  const application = SHOWN_APPLICATIONS.find((status) => status === event.applicationStatus)
  if (application) {
    return (
      <StatusBadge status={BADGES[application]}>{t(`myEvents.status.${application}`)}</StatusBadge>
    )
  }
  if (event.startAt <= now) {
    return <StatusBadge status="neutral">{t("myEvents.interested.state.STARTED")}</StatusBadge>
  }
  // Neutral either way, "Plno" too: elsewhere a full event is the goal met
  // (green on its card), but to someone who would like to go it is no good
  // news, and green in this row is kept for their own approved application.
  const free = event.maxParticipants - event.takenCount
  return (
    <StatusBadge status="neutral">
      {free > 0
        ? t("myEvents.interested.freeSpots", { count: free })
        : t("myEvents.interested.full")}
    </StatusBadge>
  )
}
