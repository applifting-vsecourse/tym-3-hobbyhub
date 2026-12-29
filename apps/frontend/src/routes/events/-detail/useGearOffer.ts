import { useSession } from "@/features/auth/hooks/useSession"
import { gearOfferOf, type GearOffer } from "@/features/gear-ad/lib/gearOffers"
import { useNoPremium } from "@/features/premium/hooks/usePremium"

type ShownGear = {
  offer: GearOffer
  /** Keeps its place but is not seen while premium is checked again. */
  isConcealed: boolean
}

/**
 * The gear to advertise at an event, or null. A visitor sees it, and so does
 * someone signed in who surely has no premium: while the session or the
 * subscription is not known, or could not be loaded, there is no ad, so a member
 * never sees it. A failed session also has no user, but that is not a visitor.
 */
export function useGearOffer(activityIcon: string | undefined): ShownGear | null {
  const { user, isPending, error } = useSession()
  const noPremium = useNoPremium({ isEnabled: user !== null })
  const isSessionKnown = !isPending && error === null
  const canSeeAds = isSessionKnown && (user === null || noPremium !== "unknown")
  const offer = canSeeAds && activityIcon !== undefined ? gearOfferOf(activityIcon) : null

  return offer && { offer, isConcealed: user !== null && noPremium === "checking" }
}
