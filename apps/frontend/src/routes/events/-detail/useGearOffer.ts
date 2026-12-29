import { useSession } from "@/features/auth/hooks/useSession"
import { gearOfferOf, type GearOffer } from "@/features/gear-ad/lib/gearOffers"
import { useSurelyHasNoPremium } from "@/features/premium/hooks/usePremium"

/**
 * The gear to advertise at an event, or null. A visitor sees it, and so does
 * someone signed in who surely has no premium: while the session or the
 * subscription is not known, or could not be loaded, there is no ad, so a member
 * never sees it. A failed session also has no user, but that is not a visitor.
 */
export function useGearOffer(activityIcon: string | undefined): GearOffer | null {
  const { user, isPending, error } = useSession()
  const hasNoPremium = useSurelyHasNoPremium({ isEnabled: user !== null })
  const isSessionKnown = !isPending && error === null
  const canSeeAds = isSessionKnown && (user === null || hasNoPremium)

  return canSeeAds && activityIcon !== undefined ? gearOfferOf(activityIcon) : null
}
