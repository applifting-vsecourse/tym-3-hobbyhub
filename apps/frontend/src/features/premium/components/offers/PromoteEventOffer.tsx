import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import { PromotionOfferSheet } from "@/features/premium/components/offers/PromotionOfferSheet"

/**
 * "Propagovat akci" among the tools of a main organizer without
 * premium. It looks the same as with premium (DESIGN.md) and opens the offer.
 */
export function PromoteEventOffer({ surface }: { surface?: "light" | "dark" }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => setIsOpen(true)}
      >
        {t("eventPromotion.open")}
      </PremiumButton>
      <PromotionOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  )
}
