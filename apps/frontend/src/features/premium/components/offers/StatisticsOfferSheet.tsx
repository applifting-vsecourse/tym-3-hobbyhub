import { ChartColumn, EyeOff, UserCheck } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import type { PromotionOfferSheetProps } from "@/features/premium/components/offers/PromotionOfferSheet"

/** The offer behind the locked statistics of an event. */
export function StatisticsOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="statistics"
      title={t("premium.offers.statistics.title")}
      figure={t("premium.offers.statistics.figure")}
      text={t("premium.offers.statistics.text")}
      facts={[
        { icon: ChartColumn, text: t("premium.offers.statistics.facts.days") },
        { icon: UserCheck, text: t("premium.offers.statistics.facts.requests") },
        { icon: EyeOff, text: t("premium.offers.statistics.facts.private") },
      ]}
    />
  )
}
