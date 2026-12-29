import { useEffect, useState } from "react"
import { useLocation } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import {
  clearPremiumReturn,
  hasPaid,
  peekPremiumReturn,
  type PremiumOfferFeature,
  type PremiumReturn,
} from "@/features/premium/lib/premiumReturn"

/**
 * Back on the page after paying for premium to get `feature`: says once, in a
 * toast, what came of it (`paidText` when it went through) and returns what they
 * left with when they now have what they came for, so the page can open it, else null.
 */
export function usePremiumReturn(
  feature: PremiumOfferFeature,
  paidText: string,
): PremiumReturn | null {
  const { t } = useTranslation()
  const href = useLocation({ select: (location) => location.href })
  const [premiumReturn] = useState(() => peekPremiumReturn(href, feature))
  useEffect(() => {
    if (!premiumReturn) return
    clearPremiumReturn()
    // One toast however often the effect runs (StrictMode).
    const id = "premium-return"
    if (hasPaid(premiumReturn.outcome)) {
      toast.success(paidText, { id })
    } else if (premiumReturn.outcome === "CANCELLED") {
      toast(t("premium.featureOffer.returned.cancelled"), { id })
    } else {
      toast.error(t("premium.featureOffer.returned.failed"), { id })
    }
  }, [premiumReturn, paidText, t])

  return premiumReturn !== null && hasPaid(premiumReturn.outcome) ? premiumReturn : null
}
