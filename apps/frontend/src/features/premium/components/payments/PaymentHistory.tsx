import { useInfiniteQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { NoMatchingResults } from "@/components/hobbyhub/filters/NoMatchingResults"
import { Loader } from "@/components/hobbyhub/Loader"
import { Button } from "@/components/ui/button"

import { paymentHistoryQueryOptions } from "@/features/premium/api/paymentRequests"
import type { PaymentFilter } from "@/features/premium/api/premiumSchemas"
import { PaymentFilters } from "@/features/premium/components/payments/PaymentHistory/PaymentFilters"
import { PaymentMonths } from "@/features/premium/components/payments/PaymentHistory/PaymentMonths"
import { PaymentsLoadError } from "@/features/premium/components/payments/PaymentsLoadError"

type PaymentHistoryProps = {
  /** From the address. */
  filter: PaymentFilter
  onFilterChange: (filter: PaymentFilter) => void
}

/**
 * ADR-0058: everything the user paid for premium, toppings and promotions,
 * refused and returned payments too. No sum of a year: nobody asked for one,
 * and whoever rarely plays would only read a reason to leave.
 */
export function PaymentHistory({ filter, onFilterChange }: PaymentHistoryProps) {
  const { t } = useTranslation()
  const query = useInfiniteQuery(paymentHistoryQueryOptions(filter))

  if (query.isPending) {
    return (
      <Loader
        variant="dice"
        label={t("premium.payments.loading")}
      />
    )
  }
  // A failed next page keeps the loaded ones; only a first load fails here.
  if (!query.data) return <PaymentsLoadError onRetry={() => void query.refetch()} />

  const payments = query.data.pages.flatMap((page) => page.items)
  const years = query.data.pages[0]?.years ?? []
  if (years.length === 0) {
    return <p className="typo-body text-muted-foreground">{t("premium.payments.empty")}</p>
  }
  return (
    <div className="flex flex-col gap-8">
      <PaymentFilters
        filter={filter}
        years={years}
        onYearChange={(year) => onFilterChange({ ...filter, year })}
      />
      {payments.length === 0 ? (
        <NoMatchingResults
          title={t("premium.payments.noMatch.title")}
          description={t("premium.payments.noMatch.description")}
          clearLabel={t("premium.payments.noMatch.clear")}
          onClearFilters={() => onFilterChange({})}
        />
      ) : (
        <PaymentMonths payments={payments} />
      )}
      {query.hasNextPage ? (
        <div className="flex flex-col items-center gap-2">
          {query.isFetchNextPageError ? (
            <p
              role="alert"
              className="typo-small text-destructive"
            >
              {t("premium.payments.loadMoreError")}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? (
              <Loader2
                aria-hidden
                className="size-4 animate-spin"
              />
            ) : null}
            {t("premium.payments.loadMore")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
