import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { isPremiumCoverId } from "@/components/hobbyhub/profile/profileCovers"

import { promotionUsageQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import { myToppingsQueryOptions } from "@/features/event-topping/api/eventToppingRequests"
import type { CancelFacts } from "@/features/premium/components/membership/PremiumSubscription/cancelFacts"
import { useIsPremium } from "@/features/premium/hooks/usePremium"
import { profileQueryOptions } from "@/features/profile/api/profileQueryOptions"

/**
 * What the window that cancels premium says about this very member. Until it is
 * known, or when it cannot be, the window leaves those lines out or general.
 */
export function useCancelFacts(userId: string): CancelFacts {
  const { t } = useTranslation()
  const isPremium = useIsPremium({ isEnabled: userId !== "" })
  const cover = useQuery({ ...profileQueryOptions(), enabled: isPremium }).data?.cover
  const promotions = useQuery({ ...promotionUsageQueryOptions(userId), enabled: isPremium }).data
  const toppings = useQuery({ ...myToppingsQueryOptions(userId), enabled: isPremium }).data

  return {
    goldCover:
      cover && isPremiumCoverId(cover) ? t(`hobbyhub.profileCover.gold.names.${cover}`) : null,
    hasUnusedAllowance:
      (promotions?.remaining ?? 0) > 0 || (toppings?.allowance?.remaining ?? 0) > 0,
    hasRunningTopping: (toppings?.events.length ?? 0) > 0,
  }
}
