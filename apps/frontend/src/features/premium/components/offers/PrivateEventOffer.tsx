import { EyeOff, Link2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"

type PrivateEventOfferProps = {
  isOpen: boolean
  onOpenChange: (isNextOpen: boolean) => void
  /** The typed event, given back after paying. */
  getDraft: () => unknown
  /** Right before leaving for the payment. */
  onLeave: () => void
}

/** The offer behind "Udělat akci soukromou" in the form of a new event. */
export function PrivateEventOffer({
  isOpen,
  onOpenChange,
  getDraft,
  onLeave,
}: PrivateEventOfferProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="private"
      title={t("events.privateEvent.title")}
      figure={t("events.privateEvent.figure")}
      text={t("events.privateEvent.text")}
      facts={[
        { icon: EyeOff, text: t("events.privateEvent.facts.hidden") },
        { icon: Link2, text: t("events.privateEvent.facts.link") },
      ]}
      getDraft={getDraft}
      onLeave={onLeave}
    />
  )
}
