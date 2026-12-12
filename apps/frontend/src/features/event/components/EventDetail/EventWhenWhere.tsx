import { useTranslation } from "react-i18next"

import LevelIcon from "@/assets/ui-icons/level.svg?react"
import MapPinIcon from "@/assets/ui-icons/map-pin.svg?react"
import { cn } from "@/lib/utils"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import {
  eventClock,
  eventDate,
  eventDay,
  eventEnd,
  eventPlace,
} from "@/features/event/lib/eventLabels"

/** When and where: the date is the main fact, so it is the one big thing. */
export function EventWhenWhere({
  event,
  now,
}: {
  readonly event: EventDetailData
  readonly now: Date
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const isToday = eventDay(t, event.startAt, now, locale) === t("events.day.today")
  const where = eventPlace(t, event)

  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
      <div className="flex flex-col">
        <p className={cn("typo-time", isToday ? "text-signal-ink" : "text-foreground")}>
          {eventDate(t, event.startAt, now, locale)}
        </p>
        <p className="typo-small text-muted-foreground">
          {eventClock(t, event.startAt, now, locale)}
        </p>
        <p className="typo-small text-muted-foreground">
          {t("hobbyhub.eventDetail.until", {
            time: eventEnd(event.startAt, event.endAt, locale),
          })}
        </p>
      </div>
      <ul className="flex flex-col gap-1.5 pt-5 typo-body text-muted-foreground">
        {where ? (
          <li className="flex items-center gap-2">
            <MapPinIcon
              aria-hidden
              className="size-4 shrink-0"
            />
            {where}
          </li>
        ) : null}
        {event.level ? (
          <li className="flex items-center gap-2">
            <LevelIcon
              aria-hidden
              className="size-4 shrink-0"
            />
            {event.level}
          </li>
        ) : null}
      </ul>
    </div>
  )
}
