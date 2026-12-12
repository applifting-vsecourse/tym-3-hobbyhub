import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumAllowance } from "@/components/hobbyhub/premium/PremiumAllowance"

import type { ToppingOverview } from "@/features/event-topping/api/eventToppingSchemas"

export function Usage({ overview }: { overview: ToppingOverview }) {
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
