import { CalendarDays, CopyPlus, Pencil } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import type { PromotionOfferSheetProps } from "@/features/premium/components/offers/PromotionOfferSheet"

/** The offer behind "Zopakovat akci" on an event that is over. */
export function RepeatEventOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="repeat"
      title={t("premium.offers.repeat.title")}
      figure={t("premium.offers.repeat.figure")}
      text={t("premium.offers.repeat.text")}
      facts={[
        { icon: CopyPlus, text: t("premium.offers.repeat.facts.filled") },
        { icon: CalendarDays, text: t("premium.offers.repeat.facts.date") },
        { icon: Pencil, text: t("premium.offers.repeat.facts.change") },
      ]}
    />
  )
}
