import backpack from "@/assets/gear/backpack.svg"
import campingStove from "@/assets/gear/camping-stove.svg"
import climbingHarness from "@/assets/gear/climbing-harness.svg"
import climbingHelmet from "@/assets/gear/climbing-helmet.svg"
import climbingShoes from "@/assets/gear/climbing-shoes.svg"
import compass from "@/assets/gear/compass.svg"
import controlFlag from "@/assets/gear/control-flag.svg"
import crampons from "@/assets/gear/crampons.svg"
import hikingBoots from "@/assets/gear/hiking-boots.svg"
import iceAxe from "@/assets/gear/ice-axe.svg"
import mountaineeringBoots from "@/assets/gear/mountaineering-boots.svg"
import runningSocks from "@/assets/gear/running-socks.svg"
import sleepingBag from "@/assets/gear/sleeping-bag.svg"
import tent from "@/assets/gear/tent.svg"
import trekkingPoles from "@/assets/gear/trekking-poles.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const outdoor = {
  turistika: {
    href: `${SHOP}/turistika`,
    products: [
      { name: "backpack", image: backpack, href: `${SHOP}/turistika/turisticke-batohy-a-krosny` },
      { name: "hikingBoots", image: hikingBoots, href: `${SHOP}/turistika/turisticke-boty` },
      { name: "trekkingPoles", image: trekkingPoles, href: `${SHOP}/turistika/trekove-hole` },
    ],
  },
  "orientacni-beh": {
    href: `${SHOP}/orientacni-beh`,
    products: [
      { name: "compass", image: compass, href: `${SHOP}/orientacni-beh/buzoly-na-orientacni-beh` },
      {
        name: "runningSocks",
        image: runningSocks,
        href: `${SHOP}/orientacni-beh/podkolenky-profazecky`,
      },
      { name: "controlFlag", image: controlFlag, href: `${SHOP}/orientacni-beh/lampiony-kleste` },
    ],
  },
  lezeni: {
    href: `${SHOP}/lezeni`,
    products: [
      { name: "climbingShoes", image: climbingShoes, href: `${SHOP}/lezeni/lezecky` },
      {
        name: "climbingHarness",
        image: climbingHarness,
        href: `${SHOP}/lezeni/lezecke-sedaky-uvazky`,
      },
      { name: "climbingHelmet", image: climbingHelmet, href: `${SHOP}/lezeni/lezecke-prilby` },
    ],
  },
  horolezectvi: {
    href: `${SHOP}/alpinismus-horolezectvi`,
    products: [
      {
        name: "mountaineeringBoots",
        image: mountaineeringBoots,
        href: `${SHOP}/alpinismus-horolezectvi/horolezecke-boty`,
      },
      { name: "iceAxe", image: iceAxe, href: `${SHOP}/alpinismus-horolezectvi/horolezecke-cepiny` },
      {
        name: "crampons",
        image: crampons,
        href: `${SHOP}/alpinismus-horolezectvi/horolezecke-macky`,
      },
    ],
  },
  kempovani: {
    href: `${SHOP}/kemping`,
    products: [
      { name: "tent", image: tent, href: `${SHOP}/kemping/stany` },
      { name: "sleepingBag", image: sleepingBag, href: `${SHOP}/kemping/spaci-pytle` },
      {
        name: "campingStove",
        image: campingStove,
        href: `${SHOP}/kemping/kempingove-varice-a-kartuse`,
      },
    ],
  },
} as const satisfies GearOffers
