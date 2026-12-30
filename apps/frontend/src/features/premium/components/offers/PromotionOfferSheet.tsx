import { BadgeCheck, Bell, Heart } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"

export type PromotionOfferSheetProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}

// The offer of premium behind each premium feature, for someone without
// it. The premium feature owns them; the pages compose them where the feature is.

/** The offer behind "Propagovat akci". */
export function PromotionOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="promote"
      title={t("eventPromotion.title")}
      figure={t("eventPromotion.offer.figure")}
      text={t("eventPromotion.offer.text")}
      facts={[
        { icon: Heart, text: t("eventPromotion.facts.who") },
        { icon: Bell, text: t("eventPromotion.facts.how") },
        { icon: BadgeCheck, text: t("eventPromotion.facts.label") },
      ]}
    />
  )
}
