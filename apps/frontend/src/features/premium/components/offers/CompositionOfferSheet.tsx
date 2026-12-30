import { Cake, EyeOff, Users } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import type { PromotionOfferSheetProps } from "@/features/premium/components/offers/PromotionOfferSheet"

/** The offer behind the locked composition of an event's participants. */
export function CompositionOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="composition"
      title={t("premium.offers.composition.title")}
      figure={t("premium.offers.composition.figure")}
      text={t("premium.offers.composition.text")}
      facts={[
        { icon: Users, text: t("premium.offers.composition.facts.gender") },
        { icon: Cake, text: t("premium.offers.composition.facts.age") },
        { icon: EyeOff, text: t("premium.offers.composition.facts.private") },
      ]}
    />
  )
}
