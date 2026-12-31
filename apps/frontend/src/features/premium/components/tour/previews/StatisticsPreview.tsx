import { useState } from "react"
import { useTranslation } from "react-i18next"

import { DayBars } from "@/components/hobbyhub/charts/DayBars"
import { Badge } from "@/components/ui/badge"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"

const VIEWS = [4, 9, 12, 7, 15, 22, 18, 11, 26, 14]
const TOTAL = VIEWS.reduce((sum, count) => sum + count, 0)
const PEOPLE = { requested: 12, approved: 9, cancelled: 1 }

export function StatisticsPreview() {
  const { t, i18n } = useTranslation()
  const [now] = useState(() => new Date())
  const dayOf = (index: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - (VIEWS.length - 1 - index))
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, options).format(date)
  const longDay = (date: Date) => format(date, { day: "numeric", month: "long" })

  return (
    <PreviewPanel
      title={t("eventStatistics.title")}
      aside={<Badge variant="secondary">{t("eventStatistics.onlyYou")}</Badge>}
    >
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="typo-numeral">{TOTAL}</span>
        <span className="typo-body text-muted-foreground">
          {t("eventStatistics.viewsSince", { count: TOTAL, date: longDay(dayOf(0)) })}
        </span>
      </p>
      <DayBars
        label={t("eventStatistics.byDay")}
        bars={VIEWS.map((count, index) => ({
          key: String(index),
          value: count,
          figure: String(count),
          label: format(dayOf(index), { day: "numeric" }),
          description: t("eventStatistics.dayViews", { count, date: longDay(dayOf(index)) }),
        }))}
      />
      <ul className="flex flex-wrap gap-x-8 gap-y-3">
        {(["requested", "approved", "cancelled"] as const).map((key) => (
          <li
            key={key}
            className="flex flex-col"
          >
            <span className="typo-numeral">{PEOPLE[key]}</span>
            <span className="typo-small text-muted-foreground">
              {t(`eventStatistics.${key}`, { count: PEOPLE[key] })}
            </span>
          </li>
        ))}
      </ul>
    </PreviewPanel>
  )
}
