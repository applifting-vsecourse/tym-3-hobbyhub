import { CalendarDays, PencilLine } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"

type EventLimitOfferProps = {
  isOpen: boolean
  onOpenChange: (isNextOpen: boolean) => void
  /** How many events may be on at once without premium, as the server says. */
  limit: number
  /** The typed event, given back after paying. */
  getDraft: () => unknown
  /** Right before leaving for the payment. */
  onLeave: () => void
}

/** What comes instead of publishing one event more than there may be without premium. */
export function EventLimitOffer({ limit, ...sheet }: EventLimitOfferProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      {...sheet}
      feature="events"
      title={t("premium.limits.events.title")}
      figure={t("premium.limits.events.figure", { limit })}
      text={t("premium.limits.events.text")}
      facts={[
        { icon: CalendarDays, text: t("premium.limits.events.facts.unlimited") },
        { icon: PencilLine, text: t("premium.limits.events.facts.kept") },
      ]}
      dismissLabel={t("premium.limits.notNow")}
    />
  )
}
