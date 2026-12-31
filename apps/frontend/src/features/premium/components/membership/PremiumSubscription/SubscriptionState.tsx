import { useTranslation } from "react-i18next"

import { PremiumCard } from "@/components/hobbyhub/premium/PremiumCard"
import { formatMoney } from "@/lib/formatMoney"

import type { Subscription } from "@/features/premium/api/premiumSchemas"
import { BuyButton } from "@/features/premium/components/membership/PremiumSubscription/BuyButton"
import { CancelAction } from "@/features/premium/components/membership/PremiumSubscription/CancelAction"
import { CardOnFile } from "@/features/premium/components/membership/PremiumSubscription/CardOnFile"
import type { PremiumSubscriptionProps } from "@/features/premium/components/membership/PremiumSubscription/premiumSubscriptionProps"
import { ResumeButton } from "@/features/premium/components/membership/PremiumSubscription/ResumeButton"
import { PremiumBenefits } from "@/features/premium/components/PremiumBenefits"

type MembershipState = "none" | "active" | "cancelled" | "renewalFailed"

const membershipOf = (subscription: Subscription): MembershipState => {
  if (!subscription.isPremium) return "none"
  // Premium still runs, but nothing renews it: the renewal failed.
  if (subscription.status === "EXPIRED") return "renewalFailed"
  return subscription.cancelAtPeriodEnd ? "cancelled" : "active"
}

export function SubscriptionState({
  subscription,
  name,
  usage,
  cancelFacts,
}: PremiumSubscriptionProps & { subscription: Subscription }) {
  const { t, i18n } = useTranslation()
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
  const membership = membershipOf(subscription)
  const card = (
    <PremiumCard
      title={t("premium.title")}
      state={t(`premium.state.${membership}`)}
      name={name}
      detail={
        membership !== "none"
          ? t("premium.validUntil", { date: end })
          : subscription.status === "EXPIRED" && end
            ? t("premium.offer.ended", { date: end })
            : t("premium.offer.anytime")
      }
      price={t("premium.offer.price", { price })}
    />
  )

  if (membership === "none") {
    return (
      <>
        {card}
        <PremiumBenefits />
        <div className="flex flex-col items-start gap-4 border-t border-border pt-8">
          <BuyButton label={t("premium.offer.buy", { price })} />
          <p className="typo-small text-muted-foreground">{t("premium.offer.terms")}</p>
        </div>
      </>
    )
  }

  return (
    <>
      {card}
      {usage}
      <div className="flex flex-col items-start gap-4 border-t border-border pt-8">
        <p className="typo-body text-foreground">
          {t(`premium.${membership}.description`, { date: end, price })}
        </p>
        {membership === "renewalFailed" ? (
          <BuyButton label={t("premium.renewalFailed.buy", { price })} />
        ) : (
          <>
            {membership === "cancelled" ? (
              <ResumeButton />
            ) : (
              <CancelAction
                end={end}
                endsAt={subscription.currentPeriodEnd}
                facts={cancelFacts}
              />
            )}
            <CardOnFile last4={subscription.cardLast4} />
          </>
        )}
      </div>
    </>
  )
}
