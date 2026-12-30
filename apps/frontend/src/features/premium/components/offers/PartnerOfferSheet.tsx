import { CalendarClock, HeartHandshake, MapPin } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import type { PromotionOfferSheetProps } from "@/features/premium/components/offers/PromotionOfferSheet"

/**
 * ADR-0044: the offer once today's "Chci hrát spolu" are used up in
 * Najdi parťáka. The search itself is free; only the limit is premium.
 */
export function PartnerOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="partner"
      title={t("partners.title")}
      figure={t("partners.offer.figure")}
      text={t("partners.offer.text")}
      facts={[
        { icon: HeartHandshake, text: t("partners.offer.facts.unlimited") },
        { icon: MapPin, text: t("partners.offer.facts.nearby") },
        { icon: CalendarClock, text: t("partners.offer.facts.tomorrow") },
      ]}
    />
  )
}
