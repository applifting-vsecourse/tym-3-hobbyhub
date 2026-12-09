import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import { paymentsQueryOptions } from "@/features/premium/api/premiumRequests"
import type { Payment } from "@/features/premium/api/premiumSchemas"

/**
 * #297, ADR-0032: the user's paid and failed payments, newest first: for
 * premium, and #299 for toppings, #334 for promotions over the monthly limit.
 */
export function PaymentHistory() {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(paymentsQueryOptions())

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 border-t border-border pt-8"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("premium.payments.title")}
      </h2>

      {query.isPending ? (
        <Loader
          variant="dice"
          label={t("premium.payments.loading")}
        />
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("premium.payments.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("premium.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : query.data.length === 0 ? (
        <p className="typo-body text-muted-foreground">{t("premium.payments.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {query.data.map((payment) => (
            <PaymentRow
              key={payment.id}
              payment={payment}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function PaymentRow({ payment }: { payment: Payment }) {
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
