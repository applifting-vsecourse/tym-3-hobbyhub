import { Link } from "@tanstack/react-router"
import { Megaphone, Timer, Users, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumCard } from "@/components/hobbyhub/premium/PremiumCard"
import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import { useDismissPremiumTeaser, useSubscription } from "@/features/premium/hooks/usePremium"
import { arePremiumOffersHidden } from "@/features/premium/lib/premiumOffers"

const HEADING_ID = "premium-invitation-heading"

type PremiumInvitationProps = {
  /** A visitor sees nothing: what premium adds needs an account. */
  isSignedIn: boolean
  /** Injectable so the week it is closed for is stable in tests. */
  now?: Date
}

/**
 * The one section about HobbyHub Premium on the home page, for someone signed
 * in who has none: the member card waiting for their name and what premium
 * would do for them. Closed, it stays away for a week together with the offer
 * under an event missing players.
 */
export function PremiumInvitation({ isSignedIn, now = new Date() }: PremiumInvitationProps) {
  const { t, i18n } = useTranslation()
  const subscription = useSubscription({ isEnabled: isSignedIn })
  const dismiss = useDismissPremiumTeaser()
  if (
    !isSignedIn ||
    !subscription ||
    subscription.isPremium ||
    arePremiumOffersHidden(subscription, now)
  ) {
    return null
  }

  return (
    <section
      aria-labelledby={HEADING_ID}
      className="grid gap-8 border-t border-border pt-8 md:grid-cols-2 md:items-center md:gap-12"
    >
      <PremiumCard
        title={t("premium.title")}
        titleAs="p"
        name={t("premium.invitation.name")}
        detail={t("premium.offer.price", {
          price: formatMoney(
            subscription.price.amount,
            subscription.price.currency,
            i18n.resolvedLanguage,
          ),
        })}
      />
      <div className="flex flex-col items-start gap-6">
        <div className="flex w-full items-start justify-between gap-3">
          <h2
            id={HEADING_ID}
            className="typo-section"
          >
            {t("premium.invitation.title")}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label={t("premium.hideOffers")}
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate()}
          >
            <X aria-hidden />
          </Button>
        </div>
        <PremiumFacts
          facts={[
            { icon: Timer, text: t("premium.invitation.facts.headStart") },
            { icon: Megaphone, text: t("premium.invitation.facts.promotion") },
            { icon: Users, text: t("premium.invitation.facts.composition") },
          ]}
        />
        <PremiumButton
          asChild
          // The section itself says what premium is.
          hasHint={false}
        >
          <Link to={ROUTES.premium}>{t("premium.invitation.open")}</Link>
        </PremiumButton>
      </div>
    </section>
  )
}
