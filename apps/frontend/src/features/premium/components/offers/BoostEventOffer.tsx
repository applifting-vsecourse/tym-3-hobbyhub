import { useState } from "react"
import { ArrowUpToLine, BadgeCheck, Megaphone } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"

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
      <PremiumOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        feature="boost"
        title={t("eventBoost.title")}
        figure={t("eventBoost.offer.figure")}
        text={t("eventBoost.offer.text")}
        facts={[
          { icon: Megaphone, text: t("eventBoost.offer.facts.promotions") },
          { icon: ArrowUpToLine, text: t("eventBoost.offer.facts.toppings") },
          { icon: BadgeCheck, text: t("eventPromotion.facts.label") },
        ]}
      />
    </>
  )
}
