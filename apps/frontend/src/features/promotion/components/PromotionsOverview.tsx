import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { promotionOverviewQueryOptions } from "@/features/promotion/api/promotionRequests"

type PromotionsOverviewProps = {
  /** The signed-in user; the promotions are their own. */
  readonly userId: string
}

/**
 * #298, ADR-0034: on the Premium page, how many of the month's promotions are
 * spent, when the count starts again, and the events topped now.
 */
export function PromotionsOverview({ userId }: PromotionsOverviewProps) {
  const { t, i18n } = useTranslation()
  const headingId = useId()
  const query = useQuery(promotionOverviewQueryOptions(userId))
  const date = (value: Date) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(value)
  const dateTime = (value: Date) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(value)

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("promotion.overview.title")}
        </h2>
        <p className="typo-body text-muted-foreground">{t("promotion.overview.description")}</p>
      </div>

      {query.isPending ? (
        <Loader
          variant="dice"
          label={t("promotion.overview.loading")}
        />
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("promotion.overview.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("promotion.sheet.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <p className="typo-label-lg text-foreground">
            {query.data.allowance
              ? t("promotion.overview.used", {
                  count: query.data.allowance.used,
                  limit: query.data.allowance.limit,
                  date: date(query.data.allowance.renewsAt),
                })
              : t("promotion.overview.noPremium")}
          </p>
          {query.data.events.length === 0 ? (
            <p className="typo-body text-muted-foreground">{t("promotion.overview.empty")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {query.data.events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-col py-3"
                >
                  <Link
                    to="/events/$eventId"
                    params={{ eventId: event.id }}
                    className="typo-label-lg text-foreground underline-offset-4 hover:underline"
                  >
                    {event.title}
                  </Link>
                  <span className="typo-small text-muted-foreground">
                    {t("promotion.overview.until", { date: dateTime(event.startAt) })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
