import { useState } from "react"
import type { LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"
import { limitEventTime } from "@/features/premium/lib/limitEvent"
import { sampleStart, type SampleEvent } from "@/features/premium/lib/sampleEvents"

type EventsPreviewProps = {
  title: string
  icon: LucideIcon
  /** `weeks` later than the next one, for an event hosted every week. */
  events: { event: SampleEvent; weeks?: number }[]
}

/** More events in a list than anyone has without premium. */
export function EventsPreview({ title, icon: Icon, events }: EventsPreviewProps) {
  const { t, i18n } = useTranslation()
  const [now] = useState(() => new Date())
  const rows = events
    .map(({ event, weeks }) => ({ event, startAt: sampleStart(event, now, weeks) }))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())

  return (
    <PreviewPanel title={title}>
      <ul className="flex flex-col divide-y divide-border">
        {rows.map(({ event, startAt }) => (
          <li
            key={startAt.getTime()}
            className="flex items-center gap-3 py-2"
          >
            <Icon className="size-5 shrink-0 text-primary" />
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
              <span className="typo-title">{t(`premium.tour.samples.events.${event}`)}</span>
              <span className="typo-small text-muted-foreground">
                {limitEventTime(t, startAt, i18n.language)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </PreviewPanel>
  )
}
