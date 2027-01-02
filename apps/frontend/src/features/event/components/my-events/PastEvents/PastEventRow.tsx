import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"

import type { PastEvent } from "@/features/event/api/myEventsSchemas"
import { MyEventRow, type ActivityLabel } from "@/features/event/components/my-events/MyEventRow"
import { pastBadgesOf } from "@/features/event/components/my-events/PastEvents/pastBadges"
import { isToRate } from "@/features/event/lib/myEvents"

/** One event of the history: how it ended for the person, and the rating while they may give it. */
export function PastEventRow({
  item,
  now,
  activityLabel,
  shouldKeepActionRoom,
}: {
  item: PastEvent
  now: Date
  activityLabel: ActivityLabel
  /** Another row of the same list has the button. */
  shouldKeepActionRoom: boolean
}) {
  const { t } = useTranslation()
  const { event, isHost, isPrivate, isHidden, participantsToRate } = item

  return (
    <MyEventRow
      event={event}
      now={now}
      activityLabel={activityLabel}
      isHost={isHost}
      isPrivate={isPrivate}
      // Also where the event is still ahead: this person is off it.
      isClosed
      hasYearAbove
      shouldKeepActionRoom={shouldKeepActionRoom}
      badge={
        <span className="flex flex-wrap gap-2">
          {pastBadgesOf(item).map(({ key, status }) => (
            <StatusBadge
              key={key}
              status={status}
            >
              {t(`myEvents.history.status.${key}`)}
            </StatusBadge>
          ))}
          {isHidden ? <StatusBadge status="neutral">{t("myEvents.hidden")}</StatusBadge> : null}
        </span>
      }
      action={
        isToRate(item) ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="max-md:h-11"
          >
            <Link
              to="/events/$eventId/ratings"
              params={{ eventId: event.id }}
            >
              {participantsToRate > 0
                ? t("myEvents.history.rateParticipants", { count: participantsToRate })
                : t("myEvents.history.rateOrganizer")}
            </Link>
          </Button>
        ) : undefined
      }
    />
  )
}
