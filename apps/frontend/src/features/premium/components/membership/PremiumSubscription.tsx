import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumCard } from "@/components/hobbyhub/premium/page/PremiumCard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { subscriptionQueryOptions } from "@/features/premium/api/premiumRequests"
import { PaymentHistory } from "@/features/premium/components/membership/PaymentHistory"
import { PageColumn } from "@/features/premium/components/membership/PremiumSubscription/PageColumn"
import type { PremiumSubscriptionProps } from "@/features/premium/components/membership/PremiumSubscription/premiumSubscriptionProps"
import { SubscriptionState } from "@/features/premium/components/membership/PremiumSubscription/SubscriptionState"

/**
 * ADR-0032: the user's premium and what to do with it: buy, cancel or take the
 * cancellation back. Premium runs to the end of the paid period whatever happens
 * to the renewals.
 */
export function PremiumSubscription(props: PremiumSubscriptionProps) {
  const { t } = useTranslation()
  const query = useQuery(subscriptionQueryOptions())

  if (query.isPending) {
    return (
      <PageColumn>
        {props.outcome}
        {/* No gold yet: a member and someone without premium each get their own. */}
        <h1 className="sr-only">{t("premium.title")}</h1>
        <Loader
          variant="dice"
          label={t("premium.loading")}
        />
      </PageColumn>
    )
  }
  if (query.isError) {
    return (
      <PageColumn>
        {props.outcome}
        <PremiumCard title={t("premium.title")} />
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("premium.loadError")}</span>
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
        <PaymentHistory />
      </PageColumn>
    )
  }
  return (
    <SubscriptionState
      {...props}
      subscription={query.data}
    />
  )
}
