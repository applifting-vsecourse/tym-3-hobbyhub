import danceBag from "@/assets/gear/dance-bag.svg"
import danceLeggings from "@/assets/gear/dance-leggings.svg"
import dancePumps from "@/assets/gear/dance-pumps.svg"
import danceShoes from "@/assets/gear/dance-shoes.svg"
import danceTop from "@/assets/gear/dance-top.svg"
import danceTrousers from "@/assets/gear/dance-trousers.svg"
import kneePads from "@/assets/gear/knee-pads.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const dance = {
  zumba: {
    href: `${SHOP}/tanec`,
    products: [
      { name: "danceShoes", image: danceShoes, href: `${SHOP}/tanec/boty-na-tanec` },
      { name: "danceLeggings", image: danceLeggings, href: `${SHOP}/tanec/tanecni-leginy` },
      { name: "danceTop", image: danceTop, href: `${SHOP}/tanec/tanecni-tricka-a-tilka` },
    ],
  },
  salsa: {
    href: `${SHOP}/tanec`,
    products: [
      { name: "danceShoes", image: danceShoes, href: `${SHOP}/tanec/boty-na-tanec` },
      { name: "danceTrousers", image: danceTrousers, href: `${SHOP}/tanec/tanecni-kalhoty` },
      { name: "danceBag", image: danceBag, href: `${SHOP}/tanec/tasky-na-tanec` },
    ],
  },
  bachata: {
    href: `${SHOP}/tanec`,
    products: [
      { name: "danceShoes", image: danceShoes, href: `${SHOP}/tanec/boty-na-tanec` },
      { name: "danceTop", image: danceTop, href: `${SHOP}/tanec/tanecni-tricka-a-tilka` },
      { name: "danceBag", image: danceBag, href: `${SHOP}/tanec/tasky-na-tanec` },
    ],
  },
  swing: {
    href: `${SHOP}/tanec`,
    products: [
      { name: "danceShoes", image: danceShoes, href: `${SHOP}/tanec/boty-na-tanec` },
      { name: "danceTrousers", image: danceTrousers, href: `${SHOP}/tanec/tanecni-kalhoty` },
      { name: "danceTop", image: danceTop, href: `${SHOP}/tanec/tanecni-tricka-a-tilka` },
    ],
  },
  "standardni-tance": {
    href: `${SHOP}/tanec`,
    products: [
      { name: "danceShoes", image: danceShoes, href: `${SHOP}/tanec/boty-na-tanec` },
      { name: "danceTrousers", image: danceTrousers, href: `${SHOP}/tanec/tanecni-kalhoty` },
      { name: "danceBag", image: danceBag, href: `${SHOP}/tanec/tasky-na-tanec` },
    ],
  },
  "street-dance": {
    href: `${SHOP}/tanec/street-dance`,
    products: [
      { name: "danceTrousers", image: danceTrousers, href: `${SHOP}/tanec/tanecni-kalhoty` },
      { name: "danceTop", image: danceTop, href: `${SHOP}/tanec/tanecni-tricka-a-tilka` },
      { name: "kneePads", image: kneePads, href: `${SHOP}/tanec/tanecni-chranice-kolen` },
    ],
  },
  "lidove-tance": {
    href: `${SHOP}/tanec`,
    products: [
      { name: "dancePumps", image: dancePumps, href: `${SHOP}/tanec/cvicky-na-tanec` },
      { name: "danceLeggings", image: danceLeggings, href: `${SHOP}/tanec/tanecni-leginy` },
      { name: "danceBag", image: danceBag, href: `${SHOP}/tanec/tasky-na-tanec` },
    ],
  },
} as const satisfies GearOffers
