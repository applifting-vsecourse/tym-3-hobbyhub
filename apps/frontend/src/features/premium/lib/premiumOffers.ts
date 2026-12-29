import type { Subscription } from "@/features/premium/api/premiumSchemas"

/**
 * The offers premium makes on its own (under an event missing players, on the
 * home page) are closed together: one closed hides them all for a week, on
 * every device.
 */
export const arePremiumOffersHidden = (
  { teaserHiddenUntil }: Pick<Subscription, "teaserHiddenUntil">,
  now: Date,
) => teaserHiddenUntil !== null && teaserHiddenUntil > now
