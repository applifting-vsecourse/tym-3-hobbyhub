import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { paymentsQueryOptions } from "@/features/premium/api/premiumRequests"
import { PaymentRow } from "@/features/premium/components/membership/PaymentHistory/PaymentRow"

/**
 * ADR-0032: the user's paid and failed payments, newest first: for
 * premium, toppings, and promotions over the monthly limit.
 */
export function PaymentHistory({
  isHiddenWhenEmpty = false,
}: {
  /** Nothing at all until there is a payment: on the offer, where most people have none. */
  isHiddenWhenEmpty?: boolean
}) {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(paymentsQueryOptions())

  if (isHiddenWhenEmpty && !query.isError && !query.data?.length) return null
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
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
