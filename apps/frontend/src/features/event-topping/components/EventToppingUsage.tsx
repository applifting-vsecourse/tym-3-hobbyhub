import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumAllowance } from "@/components/hobbyhub/premium/PremiumAllowance"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { myToppingsQueryOptions } from "@/features/event-topping/api/eventToppingRequests"
import type { ToppingOverview } from "@/features/event-topping/api/eventToppingSchemas"

/**
 * #298, ADR-0037: the toppings of the paid month on the page of premium: how
 * many are left, and which events are topped now. For someone with premium only.
 */
export function EventToppingUsage({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(myToppingsQueryOptions(userId))

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("eventTopping.usage.title")}
      </h2>
      {query.isPending ? (
        <Loader
          variant="dice"
          label={t("eventTopping.loading")}
        />
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            {t("eventTopping.usage.loadError")}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              {t("eventTopping.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <Usage overview={query.data} />
      )}
    </section>
  )
}

function Usage({ overview }: { overview: ToppingOverview }) {
  const { t, i18n } = useTranslation()
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, options).format(date)
  const { allowance, events } = overview

  return (
    <>
      {allowance ? (
        <PremiumAllowance
          remaining={allowance.remaining}
          limit={allowance.limit}
          label={t("eventTopping.remaining", {
            count: allowance.remaining,
            limit: allowance.limit,
            date: format(allowance.renewsAt, { dateStyle: "long" }),
          })}
        />
      ) : null}
      {events.length === 0 ? (
        <p className="typo-body text-muted-foreground">{t("eventTopping.usage.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {events.map(({ id, title, startAt, isPaidTopping }) => (
            <li key={id}>
              <Link
                to="/events/$eventId"
                params={{ eventId: id }}
                className="flex items-center justify-between gap-3 rounded-md py-3 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate typo-label-lg text-foreground">{title}</span>
                  <span className="typo-small text-muted-foreground">
                    {t("eventTopping.usage.until", {
                      date: format(startAt, { dateStyle: "medium", timeStyle: "short" }),
                    })}
                    {/* #299: bought over the monthly limit, not one premium included. */}
                    {isPaidTopping ? ` · ${t("eventTopping.usage.paid")}` : null}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
