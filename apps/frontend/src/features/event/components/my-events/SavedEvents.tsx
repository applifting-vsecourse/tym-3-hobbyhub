import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { SavedEvent } from "@/features/event/api/myEventsSchemas"
import { MyEventRow, type ActivityLabel } from "@/features/event/components/my-events/MyEventRow"
import { SavedEventMenu } from "@/features/event/components/my-events/SavedEvents/SavedEventMenu"

/**
 * The saved events the person still decides about, in the order of the server:
 * one with a freed seat, the watched ones, then the soonest.
 */
export function SavedEvents({
  events,
  now,
  activityLabel,
  onRemove,
  onToggleWatch,
}: {
  events: SavedEvent[]
  now: Date
  activityLabel: ActivityLabel
  onRemove: (event: SavedEvent) => void
  onToggleWatch: (event: SavedEvent, shouldWatch: boolean) => void
}) {
  const { t } = useTranslation()

  return (
    <ul>
      {events.map((event) => (
        <MyEventRow
          key={event.id}
          event={event}
          now={now}
          activityLabel={activityLabel}
          badge={
            event.watchesFreeSpot && event.startAt > now ? (
              event.hasFreedSpot ? (
                <StatusBadge status="freed">{t("myEvents.saved.freed")}</StatusBadge>
              ) : (
                <StatusBadge status="neutral">{t("myEvents.saved.watching")}</StatusBadge>
              )
            ) : undefined
          }
          menu={
            <SavedEventMenu
              event={event}
              now={now}
              onRemove={onRemove}
              onToggleWatch={onToggleWatch}
            />
          }
        />
      ))}
    </ul>
  )
}
