import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { PremiumTag } from "@/components/hobbyhub/premium/reminders/PremiumTag"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { statFigures } from "@/features/event/lib/eventDetailFacts"

type EventStatsSectionProps = {
  readonly stats: EventDetailData["stats"]
  /** Included participants needed before the server shows stats. */
  readonly minParticipants: number
  /** Introduces the numbers to a member who sees them for the first time. */
  readonly intro?: ReactNode
}

/**
 * Who goes: the median age and the genders, once enough people are in. The
 * server sends them to members of premium only, hence the tag.
 */
export function EventStatsSection({ stats, minParticipants, intro }: EventStatsSectionProps) {
  const { t } = useTranslation()

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="typo-h3 text-foreground">{t("events.detail.stats.title")}</h2>
        <PremiumTag />
      </div>
      {stats ? (
        <>
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            {statFigures(t, stats).map(({ label, value }) => (
              <div
                key={label}
                className="flex flex-col-reverse"
              >
                <dt className="typo-small text-muted-foreground">{label}</dt>
                <dd className="typo-numeral text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          {intro}
          {stats.included < stats.total ? (
            <p className="typo-small text-muted-foreground">
              {t("events.detail.stats.coverage", {
                included: stats.included,
                total: stats.total,
              })}
            </p>
          ) : null}
          {/* ADR-0039: the median never mixes app participants with the
              people outside the app; this is when it leaves the latter out. */}
          {stats.medianAge !== null && stats.medianAgeIncluded < stats.included ? (
            <p className="typo-small text-muted-foreground">
              {t("events.detail.stats.medianFromApp", { count: stats.medianAgeIncluded })}
            </p>
          ) : null}
        </>
      ) : (
        <p className="typo-small text-muted-foreground">
          {t("events.detail.stats.hidden", { count: minParticipants })}
        </p>
      )}
    </section>
  )
}
