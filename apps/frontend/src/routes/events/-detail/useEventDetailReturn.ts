import { useCallback, useEffect, useState } from "react"
import { getRouteApi, useLocation } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import {
  clearPremiumReturn,
  hasPaid,
  peekPremiumReturn,
} from "@/features/premium/lib/premiumReturn"

// Not the route itself: the route imports this hook.
const route = getRouteApi("/events/$eventId")

/**
 * What the person came to the event detail with: the topping offer right after
 * creating the event, the result of a payment for the event, or a payment for
 * premium that started from one of its tools (said in a toast).
 *
 * `canOfferTopping`: the organizer has no premium, so topping is only offered.
 */
export function useEventDetailReturn({ canOfferTopping }: { canOfferTopping: boolean }) {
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
    if (isToppingOffered && canOfferTopping) dropToppingOffer()
  }, [isToppingOffered, canOfferTopping, dropToppingOffer])

  // Back from paying for premium to promote or top this event: the
  // feature opens at once; a payment that did not go through is said so.
  const [premiumReturn] = useState(
    () => peekPremiumReturn(href, "promote") ?? peekPremiumReturn(href, "top"),
  )
  useEffect(() => {
    if (!premiumReturn) return
    clearPremiumReturn()
    // One toast however often the effect runs (StrictMode).
    const id = "premium-return"
    if (hasPaid(premiumReturn.outcome)) {
      toast.success(
        t(
          premiumReturn.feature === "top"
            ? "eventTopping.offer.returned"
            : "eventPromotion.offer.returned",
        ),
        { id },
      )
    } else if (premiumReturn.outcome === "CANCELLED") {
      toast(t("premium.featureOffer.returned.cancelled"), { id })
    } else {
      toast.error(t("premium.featureOffer.returned.failed"), { id })
    }
  }, [premiumReturn, t])
  const paidFeature =
    premiumReturn !== null && hasPaid(premiumReturn.outcome) ? premiumReturn.feature : null

  const isPromotionPaid = pay === "promotion"
  return {
    /** The gateway's signed result, for whichever of the two was paid. */
    toppingCheckout: isPromotionPaid ? undefined : checkout,
    promotionCheckout: isPromotionPaid ? checkout : undefined,
    dropCheckout,
    isPromotionOpen: paidFeature === "promote",
    isToppingOpen: isToppingOffered || paidFeature === "top",
    dropToppingOffer,
  }
}
