import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { formatMoney } from "@/lib/formatMoney"

import type { Subscription } from "@/features/premium/api/premiumSchemas"
import { NextPayment } from "@/features/premium/components/membership/PremiumSubscription/NextPayment"
import { membershipOf } from "@/features/premium/lib/membershipState"

/**
 * What happens with the subscription next, above the payments already made. It
 * is changed on the page of premium only, so there is one place that cancels.
 * Without a subscription the way to change it is all there is.
 */
export function PremiumSummary({ subscription }: { subscription?: Subscription }) {
  const { t, i18n } = useTranslation()
  const state = subscription ? membershipOf(subscription) : null
  const date = subscription?.currentPeriodEnd
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" }).format(
        subscription.currentPeriodEnd,
      )
    : null

  return (
    <div className="flex flex-col items-start gap-4">
      {subscription && date ? (
        state === "active" ? (
          <NextPayment
            date={date}
            price={formatMoney(
              subscription.price.amount,
              subscription.price.currency,
              i18n.resolvedLanguage,
            )}
            cardLast4={subscription.cardLast4}
          />
        ) : (
          <p className="typo-body text-foreground">
            {t(state ? `premium.${state}.description` : "premium.settings.ended", { date })}
          </p>
        )
      ) : null}
      <PremiumButton
        asChild
        hasHint={false}
      >
        <Link to={ROUTES.premium}>{t("premium.settings.manage")}</Link>
      </PremiumButton>
    </div>
  )
}
