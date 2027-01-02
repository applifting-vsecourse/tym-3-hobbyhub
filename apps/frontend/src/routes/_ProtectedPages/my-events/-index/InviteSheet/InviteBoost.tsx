import { useQuery } from "@tanstack/react-query"
import { ArrowUpToLine, Megaphone } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumChoice } from "@/components/hobbyhub/premium/PremiumChoice"
import { formatMoney } from "@/lib/formatMoney"
import { BoostChoices } from "@/routes/-boost/BoostChoices"
import { ChoiceLoadError } from "@/routes/-boost/ChoiceLoadError"
import { useBoostOptions, type BoostedEvent } from "@/routes/-boost/useBoostOptions"

import { subscriptionQueryOptions } from "@/features/premium/api/premiumRequests"

type InviteBoostProps = {
  event: BoostedEvent
  userId: string
  activityLabel: string
  onChoose: (step: "offer" | "promotion" | "topping") => void
}

/**
 * The people around, when friends are not enough: promoting and topping. A
 * member picks one; anyone else reads what they do and has one gold button for
 * both, for premium unlocks them at once.
 */
export function InviteBoost({ event, userId, activityLabel, onChoose }: InviteBoostProps) {
  const { t, i18n } = useTranslation()
  const { data: subscription, isError, isFetching, refetch } = useQuery(subscriptionQueryOptions())
  // Premium may have ended since; what was done for the event stays done.
  const isMember = (subscription?.isPremium ?? false) || event.isPromoted || event.isTopped
  const options = useBoostOptions(event, userId, { isEnabled: isMember })

  return (
    <div className="flex flex-col gap-4">
      <h3 className="typo-h3 text-foreground">{t("myEvents.invite.boostTitle")}</h3>
      {!subscription && isError ? (
        <ChoiceLoadError
          message={t("myEvents.invite.loadError")}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : !subscription ? (
        // Until it is known, a member must not see the offer flash by.
        <div className="flex justify-center py-4">
          <Loader
            variant="seats"
            label={t("eventBoost.loading")}
          />
        </div>
      ) : isMember ? (
        <BoostChoices
          event={event}
          options={options}
          activityLabel={activityLabel}
          onChoose={onChoose}
        />
      ) : (
        <div className="flex flex-col gap-6">
          <PremiumChoice
            icon={Megaphone}
            title={t("eventPromotion.open")}
            text={t("eventBoost.promotion.text", { activity: activityLabel })}
          />
          <PremiumChoice
            icon={ArrowUpToLine}
            title={t("eventTopping.open")}
            text={t("eventBoost.topping.text")}
          />
          <div className="flex flex-col gap-3">
            <PremiumButton
              type="button"
              hasHint={false}
              className="w-full"
              onClick={() => onChoose("offer")}
            >
              {t("myEvents.invite.unlock")}
            </PremiumButton>
            <p className="typo-small text-muted-foreground">
              {t("myEvents.invite.price", {
                price: formatMoney(
                  subscription.price.amount,
                  subscription.price.currency,
                  i18n.resolvedLanguage,
                ),
              })}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
