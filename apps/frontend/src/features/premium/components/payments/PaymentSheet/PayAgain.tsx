import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { formatMoney } from "@/lib/formatMoney"

import { subscriptionQueryOptions } from "@/features/premium/api/premiumRequests"
import type { Payment } from "@/features/premium/api/premiumSchemas"
import { BuyButton } from "@/features/premium/components/membership/PremiumSubscription/BuyButton"

/**
 * A refused payment for premium can be made good with another card. Not once
 * the person has paid since: the payment is history then and asks for nothing.
 */
export function PayAgain({ type }: { type: Payment["type"] }) {
  const { t, i18n } = useTranslation()
  const subscription = useQuery(subscriptionQueryOptions()).data

  if (type !== "INITIAL" && type !== "RENEWAL") return null
  if (!subscription || subscription.status === "ACTIVE") return null
  const price = formatMoney(
    subscription.price.amount,
    subscription.price.currency,
    i18n.resolvedLanguage,
  )
  return (
    <BuyButton
      label={t(type === "RENEWAL" ? "premium.renewalFailed.buy" : "premium.offer.buy", { price })}
      isFullWidth
    />
  )
}
