import { useTranslation } from "react-i18next"

import type { PastEvent } from "@/features/event/api/myEventsSchemas"
import type { ActivityLabel } from "@/features/event/components/my-events/MyEventRow"
import { PastEventRow } from "@/features/event/components/my-events/PastEvents/PastEventRow"
import { byMonth, isToRate } from "@/features/event/lib/myEvents"

/**
 * The person's history, month by month. What they may still rate stands on top,
 * out of its month, unless they look for something: then every event stays where
 * its time puts it.
 */
export function PastEvents({
  events,
  now,
  isFiltered,
  activityLabel,
}: {
  events: PastEvent[]
  now: Date
  isFiltered: boolean
  activityLabel: ActivityLabel
}) {
  const { t, i18n } = useTranslation()
  const toRate = isFiltered ? [] : events.filter(isToRate)
  const month = new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" })

  const section = (key: string, title: string, items: PastEvent[]) => (
    <section
      key={key}
      aria-labelledby={`history-${key}`}
      className="flex flex-col gap-3"
    >
      <h2
        id={`history-${key}`}
        className="typo-h3 text-foreground first-letter:uppercase"
      >
        {title}
      </h2>
      <ul>
        {items.map((item) => (
          <PastEventRow
            key={item.event.id}
            item={item}
            now={now}
            activityLabel={activityLabel}
            shouldKeepActionRoom={items.some(isToRate)}
          />
        ))}
      </ul>
    </section>
  )

  return (
    <div className="flex flex-col gap-8">
      {toRate.length > 0 ? section("to-rate", t("myEvents.history.toRate"), toRate) : null}
      {byMonth(events.filter((item) => !toRate.includes(item))).map((group) =>
        section(group.key, month.format(group.month), group.events),
      )}
    </div>
  )
}
