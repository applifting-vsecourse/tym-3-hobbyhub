import { useTranslation } from "react-i18next"

import { DayBars } from "@/components/hobbyhub/charts/DayBars"

import type { EventStatistics } from "@/features/event-statistics/api/eventStatisticsSchemas"

// The server says the calendar day; in UTC it stays that day whatever zone the
// reader is in.
const dateOf = (day: string) => new Date(`${day}T00:00:00Z`)

/** The numbers themselves: the opens with their days, then the people. */
export function StatisticsFigures({ statistics }: { readonly statistics: EventStatistics }) {
  const { t, i18n } = useTranslation()
  const { views, viewsSince, days, requested, approved, cancelled } = statistics
  const number = new Intl.NumberFormat(i18n.resolvedLanguage)
  const format = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { ...options, timeZone: "UTC" }).format(
      dateOf(day),
    )
  const longDay = (day: string) => format(day, { day: "numeric", month: "long" })

  const people = [
    {
      key: "requested",
      count: requested,
      text: t("eventStatistics.requested", { count: requested }),
    },
    { key: "approved", count: approved, text: t("eventStatistics.approved", { count: approved }) },
    {
      key: "cancelled",
      count: cancelled,
      text: t("eventStatistics.cancelled", { count: cancelled }),
    },
  ]

  return (
    <>
      {viewsSince === null ? (
        <p className="typo-body text-muted-foreground">{t("eventStatistics.noViews")}</p>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="typo-numeral text-foreground">{number.format(views)}</span>{" "}
            <span className="typo-body text-muted-foreground">
              {t("eventStatistics.viewsSince", { count: views, date: longDay(viewsSince) })}
            </span>
          </p>
          <DayBars
            label={t("eventStatistics.byDay")}
            bars={days.map(({ day, views: count }) => ({
              key: day,
              value: count,
              figure: number.format(count),
              label: format(day, { day: "numeric" }),
              description: t("eventStatistics.dayViews", { count, date: longDay(day) }),
            }))}
          />
        </>
      )}
      <ul className="flex flex-wrap gap-x-8 gap-y-3">
        {people.map(({ key, count, text }) => (
          <li
            key={key}
            className="flex flex-col"
          >
            <span className="typo-numeral text-foreground">{number.format(count)}</span>{" "}
            <span className="typo-small text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
