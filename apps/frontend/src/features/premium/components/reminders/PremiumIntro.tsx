import { useTranslation } from "react-i18next"

import { PremiumIntroBubble } from "@/components/hobbyhub/premium/reminders/PremiumIntroBubble"
import { Button } from "@/components/ui/button"

import type { PremiumIntro as Intro } from "@/features/premium/api/premiumSchemas"
import { useMarkIntroSeen, useSubscription } from "@/features/premium/hooks/usePremium"

/**
 * Introduces a premium feature to a member who meets it for the first time.
 * Closed once, it never comes back, on any device (ADR-0057). It goes at once
 * and quietly returns if the server did not take it.
 */
export function PremiumIntro({ intro }: { intro: Intro }) {
  const { t } = useTranslation()
  const subscription = useSubscription()
  const markSeen = useMarkIntroSeen()

  if (!subscription?.isPremium || subscription.seenIntros.includes(intro)) return null
  if (markSeen.isPending) return null

  return (
    <PremiumIntroBubble
      title={t("premium.intro.title")}
      text={t(`premium.intro.${intro}`)}
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:h-11"
          onClick={() => markSeen.mutate(intro)}
        >
          {t("premium.intro.close")}
        </Button>
      }
    />
  )
}
