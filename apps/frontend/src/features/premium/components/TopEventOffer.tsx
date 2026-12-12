import { useState } from "react"
import { ArrowUpToLine, BadgeCheck, CalendarClock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import { PremiumOfferSheet } from "@/features/premium/components/PremiumOfferSheet"

/**
 * "Topovat akci" among the tools of a main organizer without premium (#298,
 * #303): the same button as with premium, and the same offer as promoting.
 * The gold header says what the topping sheet says with premium: until when
 * the event would go first.
 */
export function TopEventOffer({ startAt, surface }: { startAt: Date; surface?: "light" | "dark" }) {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const until = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    day: "numeric",
    month: "numeric",
  }).format(startAt)

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => setIsOpen(true)}
      >
        {t("eventTopping.open")}
      </PremiumButton>
      <PremiumOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        feature="top"
        title={t("eventTopping.title")}
        figure={t("eventTopping.until", { date: until })}
        text={t("eventTopping.willBeFirst")}
        facts={[
          { icon: ArrowUpToLine, text: t("eventTopping.facts.first") },
          { icon: CalendarClock, text: t("eventTopping.facts.until") },
          { icon: BadgeCheck, text: t("eventTopping.facts.label") },
        ]}
      />
    </>
  )
}
