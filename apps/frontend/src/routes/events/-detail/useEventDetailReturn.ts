import { useCallback, useEffect, useState } from "react"
import { getRouteApi, useLocation } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import {
  clearPremiumReturn,
  hasPaid,
  peekPremiumReturn,
  type PremiumOfferFeature,
} from "@/features/premium/lib/premiumReturn"

// Not the route itself: the route imports this hook.
const route = getRouteApi("/events/$eventId")

/** The tools of the detail that offer premium, and what to say once it is paid. */
const RETURN_TEXTS = {
  boost: "eventBoost.offer.returned",
  promote: "eventPromotion.offer.returned",
  repeat: "premium.offers.repeat.returned",
  statistics: "premium.offers.statistics.returned",
  watch: "premium.offers.watch.returned",
  watchMore: "premium.limits.watch.returned",
  composition: "premium.offers.composition.returned",
} as const satisfies Partial<Record<PremiumOfferFeature, string>>

type DetailFeature = keyof typeof RETURN_TEXTS
const DETAIL_FEATURES = Object.keys(RETURN_TEXTS) as DetailFeature[]

/** The payment for premium that started on this page, if any. */
const premiumReturnTo = (href: string) => {
  for (const feature of DETAIL_FEATURES) {
    const found = peekPremiumReturn(href, feature)
    if (found) return { feature, outcome: found.outcome }
  }
  return null
}

/**
 * What the person came to the event detail with: the topping offer right after
 * creating the event, the result of a payment for the event, or a payment for
 * premium that started from one of its tools (said in a toast).
 *
 * `canOfferBoost`: the organizer has no premium, so topping is only offered.
 */
export function useEventDetailReturn({ canOfferBoost }: { canOfferBoost: boolean }) {
  const { eventId } = route.useParams()
  const { top: isToppingOffered = false, checkout, pay } = route.useSearch()
  const navigateHere = route.useNavigate()
  const { href } = useLocation()
  const { t } = useTranslation()

  // The offer is shown once; the invite link, if any, stays in the address.
  const dropToppingOffer = useCallback(
    () => void navigateHere({ search: (prev) => ({ ...prev, top: undefined }), replace: true }),
    [navigateHere],
  )
  const dropCheckout = useCallback(
    () =>
      void navigateHere({
        search: (prev) => ({ ...prev, checkout: undefined, pay: undefined }),
        replace: true,
      }),
    [navigateHere],
  )

  // Right after creating the event, someone without premium is not pushed
  // the offer: the button among the tools stays. Only the flag goes.
  useEffect(() => {
    if (isToppingOffered && canOfferBoost) dropToppingOffer()
  }, [isToppingOffered, canOfferBoost, dropToppingOffer])

  // Back from paying for premium to use one of the tools here: it opens at
  // once; a payment that did not go through is said so.
  const [premiumReturn, setPremiumReturn] = useState(() => {
    const found = premiumReturnTo(href)
    return found && { ...found, eventId }
  })
  const dropPremiumReturn = useCallback(() => setPremiumReturn(null), [])
  // The page stays mounted on the way to a similar event; what was paid for
  // must not start or open there, nor again after coming back.
  if (premiumReturn && premiumReturn.eventId !== eventId) setPremiumReturn(null)
  useEffect(() => {
    if (!premiumReturn) return
    clearPremiumReturn()
    // One toast however often the effect runs (StrictMode).
    const id = "premium-return"
    if (hasPaid(premiumReturn.outcome)) {
      toast.success(t(RETURN_TEXTS[premiumReturn.feature]), { id })
    } else if (premiumReturn.outcome === "CANCELLED") {
      toast(t("premium.featureOffer.returned.cancelled"), { id })
    } else {
      toast.error(t("premium.featureOffer.returned.failed"), { id })
    }
  }, [premiumReturn, t])
  const paidFeature =
    premiumReturn !== null && hasPaid(premiumReturn.outcome) ? premiumReturn.feature : null

  // What they paid for is on another page: the form of the new event.
  const isRepeatPaid = paidFeature === "repeat"
  useEffect(() => {
    if (!isRepeatPaid) return
    void navigateHere({ to: "/events/new", search: { repeat: eventId }, replace: true })
  }, [isRepeatPaid, navigateHere, eventId])

  const isPromotionPaid = pay === "promotion"
  return {
    /** The gateway's signed result, for whichever of the two was paid. */
    toppingCheckout: isPromotionPaid ? undefined : checkout,
    promotionCheckout: isPromotionPaid ? checkout : undefined,
    dropCheckout,
    /** Where "Zviditelnit akci" opens by itself, for someone who just paid for premium there. */
    paidBoostStep:
      paidFeature === "boost"
        ? ("choice" as const)
        : paidFeature === "promote"
          ? ("promotion" as const)
          : null,
    /** Topping is offered once, right after the event was created. */
    isToppingOffered,
    /** Set when they paid to watch this event beside another one, until it is called. */
    onPaidWatchingTaken: paidFeature === "watchMore" ? dropPremiumReturn : undefined,
    dropToppingOffer,
  }
}
