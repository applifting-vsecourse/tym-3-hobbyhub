import { ChartColumn, Megaphone, Timer, TrendingUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumConfetti } from "@/components/hobbyhub/premium/PremiumConfetti"
import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import { useSubscription } from "@/features/premium/hooks/usePremium"
import type { PremiumOfferFeature } from "@/features/premium/lib/premiumReturn"

type PremiumWelcomeProps = {
  isOpen: boolean
  /** The new member's nickname, big in the header. */
  name: string
  /** What they were buying premium for, or null when they came on their own. */
  feature: PremiumOfferFeature | null
  /** On to the feature they came for; closing the window does the same. */
  onContinue: () => void
}

/**
 * The welcome right after paying for premium: the gold header with the member's
 * name, a shot of confetti and what is worth trying first. It comes before the
 * feature the person was buying premium for, and every way out of it leads
 * there, so nobody loses their way.
 */
export function PremiumWelcome({ isOpen, name, feature, onContinue }: PremiumWelcomeProps) {
  const { t, i18n } = useTranslation()
  const subscription = useSubscription({ isEnabled: isOpen })
  const until = subscription?.currentPeriodEnd
    ? t("premium.welcome.until", {
        date: new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" }).format(
          subscription.currentPeriodEnd,
        ),
      })
    : undefined

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={(isNextOpen) => {
        if (!isNextOpen) onContinue()
      }}
      title={t("premium.welcome.title")}
      premium={{ figure: name, text: until }}
      footer={
        <Button
          type="button"
          className="w-full"
          onClick={onContinue}
        >
          {feature ? t(`premium.welcome.continue.${feature}`) : t("premium.welcome.start")}
        </Button>
      }
    >
      <PremiumConfetti />
      <PremiumFacts
        facts={[
          { icon: Megaphone, text: t("premium.welcome.facts.promotions") },
          { icon: TrendingUp, text: t("premium.welcome.facts.toppings") },
          { icon: Timer, text: t("premium.welcome.facts.headStart") },
          { icon: ChartColumn, text: t("premium.welcome.facts.statistics") },
        ]}
      />
    </ResponsiveSheet>
  )
}
