import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { InterestedEvent } from "@/features/event/api/myEventsSchemas"
import { isWatchedForSeat } from "@/features/event/components/my-events/MyEventsOverview/badges"
import { InterestedBadge } from "@/features/event/components/my-events/MyEventsOverview/InterestedBadge"

/** Where a saved event stands, and whether the person watches it for a seat. */
export function InterestedBadges({ event, now }: { event: InterestedEvent; now: Date }) {
  const { t } = useTranslation()

  return isWatchedForSeat(event, now) ? (
    <div className="flex flex-wrap gap-2">
      <InterestedBadge event={event} />
      <StatusBadge status="neutral">{t("myEvents.interested.watching")}</StatusBadge>
    </div>
  ) : (
    <InterestedBadge event={event} />
  )
}
