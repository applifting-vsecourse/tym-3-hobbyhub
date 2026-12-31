import { useState } from "react"
import { useTranslation } from "react-i18next"

import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"
import { sampleStart } from "@/features/premium/lib/sampleEvents"

/** A list of events sorted by date, with a later one on top because it is topped. */
export function ToppingPreview() {
  const { t, i18n } = useTranslation()
  const [now] = useState(() => new Date())
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, options).format(date)
  const others = (
    [
      { event: "running", place: "park", taken: 6, min: 6, max: 8 },
      { event: "badminton", place: "gym", taken: 3, min: 4, max: 4 },
    ] as const
  )
    .map((row) => ({ ...row, startAt: sampleStart(row.event, now) }))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
  const rows = [
    {
      event: "volleyball",
      place: "hall",
      taken: 5,
      min: 8,
      max: 8,
      startAt: sampleStart("volleyball", now, 1),
    } as const,
    ...others,
  ]

  return (
    <PreviewPanel
      title={t("events.list.title")}
      className="gap-2 pb-0"
    >
      <div>
        {rows.map(({ event, place, startAt, ...capacity }, index) => (
          <ScheduleRow
            key={event}
            day={format(startAt, { day: "numeric", month: "numeric" })}
            time={format(startAt, { weekday: "short", hour: "numeric", minute: "2-digit" })}
            title={t(`premium.tour.samples.events.${event}`)}
            subtitle={t(`premium.tour.samples.places.${place}`)}
            isPromoted={index === 0}
            hasSeatsText={false}
            {...capacity}
          />
        ))}
      </div>
    </PreviewPanel>
  )
}
