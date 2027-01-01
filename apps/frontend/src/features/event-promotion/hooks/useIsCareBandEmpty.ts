import { useQuery } from "@tanstack/react-query"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"

type CareOfEvent = {
  event: { id: string; isPromoted: boolean; isTopped: boolean } | undefined
  userId: string | null
  /** The page shows `EventCareBand` to this person. */
  isBandShown: boolean
}

/**
 * Whether `EventCareBand` has nothing to say: whom the promotion reached is for
 * premium, which can end with the event open, and it may not load. The page
 * then marks the event as promoted with the badge everyone else sees. False
 * while it loads, so the badge does not flash by.
 */
export function useIsCareBandEmpty({ event, userId, isBandShown }: CareOfEvent): boolean {
  const isPromotionAlone = isBandShown && event !== undefined && event.isPromoted && !event.isTopped
  const promotion = useQuery({
    ...eventPromotionQueryOptions(event?.id ?? "", userId ?? ""),
    enabled: isPromotionAlone,
  })
  if (!isPromotionAlone) return false
  return promotion.data === undefined ? promotion.isError : !promotion.data?.promotedAt
}
