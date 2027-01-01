import { useId, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { PremiumCard } from "@/components/hobbyhub/premium/page/PremiumCard"

import { BuyButton } from "@/features/premium/components/membership/PremiumSubscription/BuyButton"
import { CancelAction } from "@/features/premium/components/membership/PremiumSubscription/CancelAction"
import { CardOnFile } from "@/features/premium/components/membership/PremiumSubscription/CardOnFile"
import { NextPayment } from "@/features/premium/components/membership/PremiumSubscription/NextPayment"
import { PageColumn } from "@/features/premium/components/membership/PremiumSubscription/PageColumn"
import type { PremiumSubscriptionProps } from "@/features/premium/components/membership/PremiumSubscription/premiumSubscriptionProps"
import { ResumeButton } from "@/features/premium/components/membership/PremiumSubscription/ResumeButton"
import { RecentPayments } from "@/features/premium/components/payments/RecentPayments"
import { PremiumTour } from "@/features/premium/components/tour/PremiumTour"
import type { MembershipState } from "@/features/premium/lib/membershipState"

type MembershipProps = PremiumSubscriptionProps & {
  state: MembershipState
  /** The last day of the paid period, in words. */
  end: string
  endsAt: Date | null
  price: string
  cardLast4: string | null
}

/**
 * The page of premium for a member: the card and what is left of this month,
 * the subscription with its payments, then everything premium can do with the
 * way to each feature. Cancelling comes before the pictures, not after them.
 */
export function Membership({
  name,
  image,
  usage,
  outcome,
  cancelFacts,
  state,
  end,
  endsAt,
  price,
  cardLast4,
}: MembershipProps) {
  const { t } = useTranslation()
  const usageId = useId()
  const subscriptionId = useId()
  const management: ReactNode =
    state === "renewalFailed" ? (
      <BuyButton label={t("premium.renewalFailed.buy", { price })} />
    ) : (
      <>
        {state === "cancelled" ? (
          <ResumeButton />
        ) : (
          <CancelAction
            end={end}
            endsAt={endsAt}
            facts={cancelFacts}
          />
        )}
        {/* The next payment already names the card. */}
        <CardOnFile last4={state === "active" ? null : cardLast4} />
      </>
    )

  return (
    <PageColumn>
      {outcome}
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
        <PremiumCard
          title={t("premium.title")}
          state={t(`premium.state.${state}`)}
          name={name}
          detail={t("premium.validUntil", { date: end })}
          price={t("premium.offer.price", { price })}
        />
        {usage ? (
          <section
            aria-labelledby={usageId}
            className="flex flex-col gap-6"
          >
            <h2
              id={usageId}
              className="typo-h3 text-foreground"
            >
              {t("premium.membership.remaining")}
            </h2>
            {usage}
          </section>
        ) : null}
      </div>
      <section
        aria-labelledby={subscriptionId}
        className="flex flex-col gap-6 border-t border-border pt-8"
      >
        <h2
          id={subscriptionId}
          className="typo-h2 text-foreground md:typo-h1"
        >
          {t("premium.membership.subscription")}
        </h2>
        <div className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
          <div className="flex flex-col items-start gap-4">
            {state === "active" ? (
              <NextPayment
                date={end}
                price={price}
                cardLast4={cardLast4}
              />
            ) : (
              <p className="typo-body text-foreground">
                {t(`premium.${state}.description`, { date: end, price })}
              </p>
            )}
            {management}
          </div>
          <RecentPayments />
        </div>
      </section>
      <PremiumTour
        name={name}
        image={image}
        isMember
      />
    </PageColumn>
  )
}
