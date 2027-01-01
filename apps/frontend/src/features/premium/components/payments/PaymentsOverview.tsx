import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import { subscriptionQueryOptions } from "@/features/premium/api/premiumRequests"
import type { PaymentFilter } from "@/features/premium/api/premiumSchemas"
import { PaymentHistory } from "@/features/premium/components/payments/PaymentHistory"
import { PremiumSummary } from "@/features/premium/components/payments/PaymentsOverview/PremiumSummary"

type PaymentsOverviewProps = {
  /** From the address. */
  filter: PaymentFilter
  onFilterChange: (filter: PaymentFilter) => void
}

/**
 * ADR-0058, ADR-0059: the payments in Nastavení: the next one, and everything
 * paid so far. Whoever never had premium reads what would be here, and may look
 * at what premium is.
 */
export function PaymentsOverview({ filter, onFilterChange }: PaymentsOverviewProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(subscriptionQueryOptions())
  const history = (
    <PaymentHistory
      filter={filter}
      onFilterChange={onFilterChange}
    />
  )

  if (query.isPending) {
    return (
      <Loader
        variant="dice"
        label={t("premium.payments.loading")}
      />
    )
  }
  if (query.data?.status === "NONE") {
    return (
      <>
        {history}
        <PremiumButton
          asChild
          hasHint={false}
          className="self-start"
        >
          <Link to={ROUTES.premium}>{t("premium.settings.discover")}</Link>
        </PremiumButton>
      </>
    )
  }
  return (
    <>
      {/* The history is worth reading even when the subscription fails to load. */}
      <PremiumSummary subscription={query.data} />
      <section
        aria-labelledby={headingId}
        className="flex flex-col gap-4 border-t border-border pt-8"
      >
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("premium.payments.historyTitle")}
        </h2>
        {history}
      </section>
    </>
  )
}
