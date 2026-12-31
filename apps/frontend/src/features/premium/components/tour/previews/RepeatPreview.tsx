import { useState } from "react"
import { CalendarDays } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { capitalized } from "@/lib/text"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"
import { sampleStart } from "@/features/premium/lib/sampleEvents"

const HOUR_MS = 60 * 60 * 1000

/** The new event after the last one: only its day is left to pick. */
export function RepeatPreview() {
  const { t, i18n } = useTranslation()
  const [now] = useState(() => new Date())
  const days = [0, 1, 2].map((weeks) => sampleStart("volleyball", now, weeks))
  const [first = now] = days
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, options).format(date)
  const time = [first, new Date(first.getTime() + 2 * HOUR_MS)]
    .map((date) => format(date, { hour: "numeric", minute: "2-digit" }))
    .join("–")

  return (
    <PreviewPanel title={t("events.repeat.title")}>
      <ToggleGroup
        type="single"
        variant="chip"
        spacing={2}
        value={String(first.getTime())}
        className="flex-wrap"
      >
        {days.map((day) => (
          <ToggleGroupItem
            key={day.getTime()}
            value={String(day.getTime())}
            className="px-4"
          >
            {capitalized(
              format(day, { weekday: "short", day: "numeric", month: "numeric" }),
              i18n.language,
            )}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem
          value="other"
          className="px-4"
        >
          <CalendarDays />
          {t("events.repeat.otherDay")}
        </ToggleGroupItem>
      </ToggleGroup>
      <p className="typo-small text-muted-foreground">
        {t("events.repeat.note", { time, title: t("premium.tour.samples.events.volleyball") })}
      </p>
    </PreviewPanel>
  )
}
