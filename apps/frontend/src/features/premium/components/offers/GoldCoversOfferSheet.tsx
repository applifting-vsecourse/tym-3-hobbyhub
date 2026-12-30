import { Hourglass, Image, Medal } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import type { PromotionOfferSheetProps } from "@/features/premium/components/offers/PromotionOfferSheet"

/** The offer behind "Odemknout zlaté obálky" in the choice of a profile cover. */
export function GoldCoversOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="cover"
      title={t("premium.offers.cover.title")}
      figure={t("premium.offers.cover.figure")}
      text={t("premium.offers.cover.text")}
      facts={[
        { icon: Image, text: t("premium.offers.cover.facts.choose") },
        { icon: Medal, text: t("premium.offers.cover.facts.badge") },
        { icon: Hourglass, text: t("premium.offers.cover.facts.kept") },
      ]}
    />
  )
}
