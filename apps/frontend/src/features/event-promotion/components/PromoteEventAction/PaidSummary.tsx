import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"

import type { EventPromotionState } from "@/features/event-promotion/api/eventPromotionSchemas"
import type { PromoteEventActionProps } from "@/features/event-promotion/components/PromoteEventAction/promoteEventActionProps"

/** #334, step 2: what is paid for, before leaving for the gateway. */
export function PaidSummary({
  event,
  state,
}: {
  event: PromoteEventActionProps["event"]
  state: EventPromotionState
}) {
  const { t, i18n } = useTranslation()
  const when = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(event.startAt)
  const { recipients } = state
  const rows = [
    { term: t("eventPromotion.paid.summary.event"), value: `${event.title}, ${when}` },
    {
      term: t("eventPromotion.paid.summary.reach"),
      value:
        recipients.size === "COUNTED"
          ? t("eventPromotion.paid.summary.reachCounted", { count: recipients.count })
          : t("eventPromotion.paid.summary.reachFew"),
    },
    {
      term: t("eventPromotion.paid.summary.label"),
      value: t("eventPromotion.paid.summary.labelValue"),
    },
  ]

  return (
    <>
      <dl className="flex flex-col divide-y divide-border">
        {rows.map(({ term, value }) => (
          <div
            key={term}
            className="flex justify-between gap-4 py-3"
          >
            <dt className="typo-body text-muted-foreground">{term}</dt>
            <dd className="text-right typo-body text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <Alert>
        <Info aria-hidden />
        <AlertDescription>{t("eventPromotion.paid.summary.refund")}</AlertDescription>
      </Alert>
      <p className="typo-small text-muted-foreground">
        {t("eventPromotion.paid.summary.cap", {
          count: state.paid.remaining,
          limit: state.paid.limit,
        })}
      </p>
    </>
  )
}
