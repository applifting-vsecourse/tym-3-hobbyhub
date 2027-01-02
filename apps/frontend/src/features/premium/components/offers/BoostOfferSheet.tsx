import type { RefObject } from "react"
import { ArrowUpToLine, BadgeCheck, Megaphone } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"

type BoostOfferSheetProps = {
  isOpen: boolean
  onOpenChange: (isNextOpen: boolean) => void
  /** The event it was opened for, where the page it returns to has more of them. */
  eventId?: string
  /** What opened it, where that is outside of it. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/** Premium for getting an event noticed: one offer for promoting and topping, which it unlocks at once. */
export function BoostOfferSheet({
  isOpen,
  onOpenChange,
  eventId,
  returnFocusRef,
}: BoostOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      returnFocusRef={returnFocusRef}
      feature="boost"
      title={t("eventBoost.title")}
      figure={t("eventBoost.offer.figure")}
      text={t("eventBoost.offer.text")}
      facts={[
        { icon: Megaphone, text: t("eventBoost.offer.facts.promotions") },
        { icon: ArrowUpToLine, text: t("eventBoost.offer.facts.toppings") },
        { icon: BadgeCheck, text: t("eventPromotion.facts.label") },
      ]}
      getDraft={() => eventId}
    />
  )
}
