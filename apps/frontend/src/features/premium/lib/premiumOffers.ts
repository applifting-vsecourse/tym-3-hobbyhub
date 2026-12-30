import type { Subscription } from "@/features/premium/api/premiumSchemas"

/**
 * The offer premium makes on its own, under an event missing players. Closed
 * under one event it stays away from all of them for a week, on every device.
 */
export const arePremiumOffersHidden = (
  { teaserHiddenUntil }: Pick<Subscription, "teaserHiddenUntil">,
  now: Date,
) => teaserHiddenUntil !== null && teaserHiddenUntil > now
