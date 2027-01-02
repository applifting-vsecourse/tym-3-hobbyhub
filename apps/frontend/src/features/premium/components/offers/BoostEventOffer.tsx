import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import { BoostOfferSheet } from "@/features/premium/components/offers/BoostOfferSheet"

/**
 * "Zviditelnit akci" among the tools of a main organizer without premium: the
 * same button as with it. One offer covers promoting and topping, for premium
 * unlocks both at once; after paying, the person comes back to choose.
 */
export function BoostEventOffer({ surface }: { surface?: "light" | "dark" }) {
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
        {t("eventBoost.title")}
      </PremiumButton>
      <BoostOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  )
}
