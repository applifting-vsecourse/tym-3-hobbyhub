import type { Activity } from "@/components/hobbyhub/activity/ActivityIcon"

// Plain categories of the public shop: no tracking parameters, nothing about
// the person who clicks. The shop answers an address it does not know with its
// home page, not an error, so open a new link and check the page's title.
export const SHOP = "https://www.decathlon.cz/vsechny-sporty"

/** `name` is the key of the product's name in `gearAd.products`. */
type GearProduct = { name: string; image: string; href: string }

export type GearOffers = Partial<
  Record<Activity, { href: string; products: readonly [GearProduct, GearProduct, GearProduct] }>
>
