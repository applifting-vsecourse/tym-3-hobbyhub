import { useEffect, useState } from "react"
import { useLocation } from "@tanstack/react-router"
import { toast } from "sonner"

import {
  clearPremiumReturn,
  hasPaid,
  peekPremiumReturn,
  type PremiumOfferFeature,
} from "@/features/premium/lib/premiumReturn"

/**
 * Back on a form after leaving it to pay for premium: gives back what was typed
 * and says once, in a toast, what came of the payment (`paidTexts` of the
 * feature it was for, `keptText` when it did not go through). Null for someone
 * who just opened the form.
 */
export function usePremiumDraftReturn<TFeature extends PremiumOfferFeature>(
  paidTexts: Record<TFeature, string>,
  keptText: string,
): { feature: TFeature; draft: unknown; hasPaid: boolean } | null {
  const href = useLocation({ select: (location) => location.href })
  const [found] = useState(() => {
    for (const feature of Object.keys(paidTexts) as TFeature[]) {
      const premiumReturn = peekPremiumReturn(href, feature)
      if (premiumReturn) {
        return { feature, draft: premiumReturn.draft, hasPaid: hasPaid(premiumReturn.outcome) }
      }
    }
    return null
  })
  const paidText = found ? paidTexts[found.feature] : ""
  useEffect(() => {
    if (!found) return
    clearPremiumReturn()
    // One toast however often the effect runs (StrictMode).
    const id = "premium-return"
    if (found.hasPaid) toast.success(paidText, { id })
    else toast.error(keptText, { id })
  }, [found, paidText, keptText])

  return found
}
