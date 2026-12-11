import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { formatMoney } from "@/lib/formatMoney"

import type { Payment } from "@/features/premium/api/premiumSchemas"

export function PaymentRow({ payment }: { payment: Payment }) {
  const { t, i18n } = useTranslation()
  const date = (value: Date) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(value)
  const isPaid = payment.status === "SUCCEEDED"

  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-col">
        {payment.event ? (
          <Link
            to="/events/$eventId"
            params={{ eventId: payment.event.id }}
            className="truncate typo-label-lg text-foreground underline-offset-4 hover:underline"
          >
            {t(
              payment.type === "EVENT_PROMOTION"
                ? "premium.payments.promotionOf"
                : "premium.payments.toppingOf",
              { title: payment.event.title },
            )}
          </Link>
        ) : (
          <span className="typo-label-lg text-foreground">
            {t(`premium.payments.type.${payment.type}`)}
          </span>
        )}
        <span className="typo-small text-muted-foreground">
          {isPaid && payment.periodStart && payment.periodEnd
            ? t("premium.payments.period", {
                from: date(payment.periodStart),
                to: date(payment.periodEnd),
              })
            : date(payment.createdAt)}
        </span>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="typo-label-lg text-foreground">
          {formatMoney(payment.amount, payment.currency, i18n.resolvedLanguage)}
        </span>
        <StatusBadge status={isPaid ? "approved" : "rejected"}>
          {t(isPaid ? "premium.payments.paid" : "premium.payments.failed")}
        </StatusBadge>
      </div>
    </li>
  )
}
