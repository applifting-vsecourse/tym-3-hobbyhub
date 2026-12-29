import { useSession } from "@/features/auth/hooks/useSession"
import { gearOfferOf, type GearOffer } from "@/features/gear-ad/lib/gearOffers"
import { useSubscription } from "@/features/premium/hooks/usePremium"

/**
 * The gear to advertise at an event, or null. A visitor sees it, and so does
 * someone signed in who surely has no premium: while the session or the
 * subscription is not known there is no ad, so a member never sees it flash by.
 */
export function useGearOffer(activityIcon: string | undefined): GearOffer | null {
  const { user, isPending } = useSession()
  const subscription = useSubscription({ isEnabled: user !== null })
  const canSeeAds = !isPending && (user === null || subscription?.isPremium === false)

  return canSeeAds && activityIcon !== undefined ? gearOfferOf(activityIcon) : null
}
