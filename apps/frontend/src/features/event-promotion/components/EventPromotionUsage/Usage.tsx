import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumAllowance } from "@/components/hobbyhub/premium/PremiumAllowance"

import type { PromotionUsage } from "@/features/event-promotion/api/eventPromotionSchemas"

export function Usage({ usage }: { usage: PromotionUsage }) {
  const { t, i18n } = useTranslation()
  const format = (date: Date, dateStyle: "long" | "medium") =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle }).format(date)

  return (
    <>
      <PremiumAllowance
        remaining={usage.remaining}
        limit={usage.limit}
        label={t("eventPromotion.remaining", {
          count: usage.remaining,
          limit: usage.limit,
          date: format(usage.periodEndsAt, "long"),
        })}
      />
      {usage.promotions.length === 0 ? (
        <p className="typo-body text-muted-foreground">{t("eventPromotion.usage.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {usage.promotions.map(({ eventId, eventTitle, promotedAt, recipients, isPaid }) => (
            <li key={eventId}>
              <Link
                to="/events/$eventId"
                params={{ eventId }}
                className="flex items-center justify-between gap-3 rounded-md py-3 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate typo-label-lg text-foreground">{eventTitle}</span>
                  <span className="typo-small text-muted-foreground">
                    {[
                      format(promotedAt, "medium"),
                      recipients.size === "COUNTED"
                        ? t("eventPromotion.usage.invited", { number: recipients.count })
                        : t("eventPromotion.usage.invitedFew"),
                      // #334: bought over the monthly limit.
                      ...(isPaid ? [t("eventPromotion.usage.paid")] : []),
                    ].join(" · ")}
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
