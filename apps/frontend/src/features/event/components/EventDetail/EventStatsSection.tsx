import { useTranslation } from "react-i18next"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { statFigures } from "@/features/event/components/EventDetail/eventDetailFacts"

type EventStatsSectionProps = {
  readonly stats: EventDetailData["stats"]
  /** Included participants needed before the server shows stats. */
  readonly minParticipants: number
}

/** Who goes: the median age and the genders, once enough people are in. */
export function EventStatsSection({ stats, minParticipants }: EventStatsSectionProps) {
  const { t } = useTranslation()

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4">
      <h2 className="typo-h3 text-foreground">{t("events.detail.stats.title")}</h2>
      {stats ? (
        <>
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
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
