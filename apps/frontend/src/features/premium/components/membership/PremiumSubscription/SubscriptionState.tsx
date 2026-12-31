import { useTranslation } from "react-i18next"

import { formatMoney } from "@/lib/formatMoney"

import type { Subscription } from "@/features/premium/api/premiumSchemas"
import {
  Membership,
  type MembershipState,
} from "@/features/premium/components/membership/PremiumSubscription/Membership"
import { PremiumOffer } from "@/features/premium/components/membership/PremiumSubscription/PremiumOffer"
import type { PremiumSubscriptionProps } from "@/features/premium/components/membership/PremiumSubscription/premiumSubscriptionProps"

const membershipOf = (subscription: Subscription): MembershipState | null => {
  if (!subscription.isPremium) return null
  // Premium still runs, but nothing renews it: the renewal failed.
  if (subscription.status === "EXPIRED") return "renewalFailed"
  return subscription.cancelAtPeriodEnd ? "cancelled" : "active"
}

/** The page by who came: the offer for someone without premium, the membership for a member. */
export function SubscriptionState({
  subscription,
  name,
  image,
  usage,
  outcome,
  cancelFacts,
}: PremiumSubscriptionProps & { subscription: Subscription }) {
  const { i18n } = useTranslation()
  const price = formatMoney(
    subscription.price.amount,
    subscription.price.currency,
    i18n.resolvedLanguage,
  )
  const end = subscription.currentPeriodEnd
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" }).format(
        subscription.currentPeriodEnd,
      )
    : ""
  const state = membershipOf(subscription)

  if (state === null) {
    return (
      <PremiumOffer
        name={name}
        image={image}
        price={price}
        endedOn={subscription.status === "EXPIRED" && end ? end : null}
        outcome={outcome}
      />
    )
  }
  return (
    <Membership
      name={name}
      image={image}
      usage={usage}
      outcome={outcome}
      cancelFacts={cancelFacts}
      state={state}
      end={end}
      endsAt={subscription.currentPeriodEnd}
      price={price}
      cardLast4={subscription.cardLast4}
    />
  )
}
