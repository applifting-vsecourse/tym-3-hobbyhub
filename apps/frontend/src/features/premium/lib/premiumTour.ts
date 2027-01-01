import { linkOptions } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import type { PremiumOfferFeature } from "@/features/premium/lib/premiumReturn"

/** Where a member uses each benefit the page of premium shows. */
export const TOUR_LINKS = {
  headStart: linkOptions({ to: ROUTES.myEvents, search: { tab: "interested" } }),
  composition: linkOptions({ to: ROUTES.events }),
  watching: linkOptions({ to: ROUTES.myEvents, search: { tab: "interested" } }),
  look: linkOptions({ to: ROUTES.profileEdit }),
  partners: linkOptions({ to: ROUTES.partners }),
  promotions: linkOptions({ to: ROUTES.myEvents, search: { tab: "hosted" } }),
  toppings: linkOptions({ to: ROUTES.myEvents, search: { tab: "hosted" } }),
  statistics: linkOptions({ to: ROUTES.myEvents, search: { tab: "hosted" } }),
  repeat: linkOptions({ to: ROUTES.myEvents, search: { tab: "hosted" } }),
  unlimited: linkOptions({ to: ROUTES.newEvent }),
  private: linkOptions({ to: ROUTES.newEvent }),
} as const

export type TourBenefitKey = keyof typeof TOUR_LINKS

/** The id of a benefit on the page, and the hash of the address that leads to it. */
export const tourAnchor = (benefit: TourBenefitKey) => `benefit-${benefit}`

/** The benefit that explains the feature an offer is about. */
export const BENEFIT_OF_FEATURE: Record<PremiumOfferFeature, TourBenefitKey> = {
  boost: "promotions",
  composition: "composition",
  cover: "look",
  events: "unlimited",
  groups: "unlimited",
  partner: "partners",
  private: "private",
  promote: "promotions",
  repeat: "repeat",
  statistics: "statistics",
  watch: "headStart",
  watchMore: "watching",
}
