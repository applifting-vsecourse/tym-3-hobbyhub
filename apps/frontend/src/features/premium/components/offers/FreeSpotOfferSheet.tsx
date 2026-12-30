import { Bell, Clock, Mail, Timer } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import type { PromotionOfferSheetProps } from "@/features/premium/components/offers/PromotionOfferSheet"

/** The offer of the head start on a freed seat, beside watching a full event. */
export function FreeSpotOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="watch"
      title={t("premium.offers.watch.title")}
      figure={t("premium.offers.watch.figure")}
      text={t("premium.offers.watch.text")}
      facts={[
        { icon: Timer, text: t("premium.offers.watch.facts.first") },
        { icon: Mail, text: t("premium.offers.watch.facts.where") },
        { icon: Clock, text: t("premium.offers.watch.facts.near") },
        { icon: Bell, text: t("premium.offers.watch.facts.unlimited") },
      ]}
    />
  )
}
