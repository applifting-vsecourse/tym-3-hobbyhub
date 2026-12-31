import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Eye } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumTag } from "@/components/hobbyhub/premium/reminders/PremiumTag"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import { eventStatisticsQueryOptions } from "@/features/event-statistics/api/eventStatisticsRequests"
import { StatisticsFigures } from "@/features/event-statistics/components/EventStatistics/StatisticsFigures"

type EventStatisticsProps = {
  readonly eventId: string
  readonly userId: string
  /** Introduces the numbers to a member who sees them for the first time. */
  readonly intro?: ReactNode
}

/**
 * How much interest the event drew: how many times its detail was opened, day
 * by day, and how many people asked, got a seat and cancelled. For its main
 * organizer with premium only; the page renders it for nobody else.
 */
export function EventStatistics({ eventId, userId, intro }: EventStatisticsProps) {
  const { t } = useTranslation()
  const statistics = useQuery(eventStatisticsQueryOptions(eventId, userId))

  return (
    <section
      aria-labelledby="event-statistics-heading"
      className="flex flex-col gap-4 border-t border-border pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="event-statistics-heading"
          className="typo-h3 text-foreground"
        >
          {t("eventStatistics.title")}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <PremiumTag />
          <Badge variant="secondary">
            <Eye aria-hidden />
            {t("eventStatistics.onlyYou")}
          </Badge>
        </div>
      </div>
      {statistics.isPending ? (
        <div className="flex justify-center py-4">
          <Loader
            variant="seats"
            label={t("eventStatistics.loading")}
          />
        </div>
      ) : statistics.isError ? (
        <Alert variant="destructive">
          <AlertTitle>{t("eventStatistics.loadError")}</AlertTitle>
          <AlertDescription className="flex items-center justify-end gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void statistics.refetch()}
            >
              {t("events.list.reload")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <StatisticsFigures statistics={statistics.data} />
          {/* Nothing to introduce until somebody has opened the event. */}
          {statistics.data.viewsSince === null ? null : intro}
        </>
      )}
    </section>
  )
}
