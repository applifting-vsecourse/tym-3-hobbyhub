import { useTranslation } from "react-i18next"

import { PremiumAllowance } from "@/components/hobbyhub/PremiumAllowance"

import type { EventPromotionState } from "@/features/event-promotion/api/eventPromotionSchemas"
import { formatLongDate } from "@/features/event-promotion/components/PromoteEventAction/formatLongDate"

/**
 * #334, step 1: the included promotions are used up, and here is one more.
 * The limit of paid ones is not the point here; the summary mentions it.
 */
export function PaidOffer({ state, price }: { state: EventPromotionState; price: string }) {
  const { t, i18n } = useTranslation()
  return (
    <>
      <PremiumAllowance
        remaining={state.remaining}
        limit={state.limit}
        label={t("eventPromotion.paid.used", {
          date: formatLongDate(i18n.resolvedLanguage, state.periodEndsAt),
        })}
      />
      <div className="flex flex-col gap-1 border-t border-border pt-4">
        <h3 className="typo-title text-foreground">{t("eventPromotion.paid.teaserTitle")}</h3>
        <p className="typo-body text-foreground">
          {t("eventPromotion.paid.teaserText", { price })}
        </p>
      </div>
    </>
  )
}
