import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumCard } from "@/components/hobbyhub/premium/PremiumCard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { subscriptionQueryOptions } from "@/features/premium/api/premiumRequests"
import type { PremiumSubscriptionProps } from "@/features/premium/components/membership/PremiumSubscription/premiumSubscriptionProps"
import { SubscriptionState } from "@/features/premium/components/membership/PremiumSubscription/SubscriptionState"

/**
 * ADR-0032: the user's premium and the one thing to do with it: buy,
 * cancel or take the cancellation back. Premium runs to the end of the paid
 * period whatever happens to the renewals. The gold card on top, then
 * what was used of it this month, or what it would unlock.
 */
export function PremiumSubscription({ name, usage, cancelFacts }: PremiumSubscriptionProps) {
  const { t } = useTranslation()
  const query = useQuery(subscriptionQueryOptions())

  if (query.isPending) {
    return (
      <>
        <PremiumCard title={t("premium.title")} />
        <Loader
          variant="dice"
          label={t("premium.loading")}
        />
      </>
    )
  }
  if (query.isError) {
    return (
      <>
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
      </>
    )
  }
  return (
    <SubscriptionState
      subscription={query.data}
      name={name}
      usage={usage}
      cancelFacts={cancelFacts}
    />
  )
}
