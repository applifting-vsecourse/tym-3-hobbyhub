import { useQuery } from "@tanstack/react-query"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import { promotionOptionOf } from "@/features/event-promotion/lib/promotionOption"
import { myToppingsQueryOptions } from "@/features/event-topping/api/eventToppingRequests"
import { toppingOptionOf } from "@/features/event-topping/lib/toppingOption"

/** What the choice of promoting and topping needs to know of the event. */
export type BoostedEvent = { id: string; isPromoted: boolean; isTopped: boolean }

const isUsable = (option: string | null) => option === "included" || option === "paid"

/**
 * What the main organizer with premium may still do to get the event noticed.
 * `shouldLoadToppings`: the toppings alone are asked for sooner, for an offer
 * of them that opens by itself.
 */
export function useBoostOptions(
  event: BoostedEvent,
  userId: string,
  { isEnabled, shouldLoadToppings = false }: { isEnabled: boolean; shouldLoadToppings?: boolean },
) {
  const promotion = useQuery({
    ...eventPromotionQueryOptions(event.id, userId),
    enabled: isEnabled,
  })
  const toppings = useQuery({
    ...myToppingsQueryOptions(userId),
    enabled: isEnabled || shouldLoadToppings,
  })
  const promotionOption =
    promotion.data === undefined ? null : promotionOptionOf(promotion.data, event.isPromoted)
  const toppingOption = toppings.data
    ? toppingOptionOf(toppings.data.allowance, event.isTopped)
    : null

  return {
    promotion,
    toppings,
    isToppingUsable: isUsable(toppingOption),
    // One loader until both answered for the first time. After that each choice
    // stands on its own: trying one again must not hide the other, usable one.
    isLoading: !promotion.isFetched || !toppings.isFetched,
    hasChoice: isUsable(toppingOption) || isUsable(promotionOption),
    // Premium ended with the event open. One used for it already needs none.
    isWithoutPremium: promotionOption === "noPremium" || toppingOption === "noPremium",
  }
}

export type BoostOptions = ReturnType<typeof useBoostOptions>
