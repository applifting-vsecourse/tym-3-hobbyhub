import boxingGloves from "@/assets/gear/boxing-gloves.svg"
import handWraps from "@/assets/gear/hand-wraps.svg"
import jiuJitsuGi from "@/assets/gear/jiu-jitsu-gi.svg"
import martialArtsBelt from "@/assets/gear/martial-arts-belt.svg"
import martialArtsGi from "@/assets/gear/martial-arts-gi.svg"
import mouthguard from "@/assets/gear/mouthguard.svg"
import muayThaiShinGuards from "@/assets/gear/muay-thai-shin-guards.svg"
import muayThaiShorts from "@/assets/gear/muay-thai-shorts.svg"
import punchingBag from "@/assets/gear/punching-bag.svg"
import rashguard from "@/assets/gear/rashguard.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const martialArts = {
  box: {
    href: `${SHOP}/box`,
    products: [
      { name: "boxingGloves", image: boxingGloves, href: `${SHOP}/box/boxerske-rukavice` },
      { name: "handWraps", image: handWraps, href: `${SHOP}/box/bandaze-na-box` },
      { name: "punchingBag", image: punchingBag, href: `${SHOP}/box/boxovaci-pytle` },
    ],
  },
  karate: {
    href: `${SHOP}/bojova-umeni/karate`,
    products: [
      { name: "karateGi", image: martialArtsGi, href: `${SHOP}/bojova-umeni/kimona-na-karate` },
      {
        name: "martialArtsBelt",
        image: martialArtsBelt,
        href: `${SHOP}/bojova-umeni/pasky-a-zori-na-karate`,
      },
      { name: "mouthguard", image: mouthguard, href: `${SHOP}/bojova-umeni/chranice-na-karate` },
    ],
  },
  judo: {
    href: `${SHOP}/bojova-umeni/judo-a-aikido`,
    products: [
      {
        name: "judoGi",
        image: martialArtsGi,
        href: `${SHOP}/bojova-umeni/kimona-na-judo-a-aikido`,
      },
      {
        name: "martialArtsBelt",
        image: martialArtsBelt,
        href: `${SHOP}/bojova-umeni/pasky-a-zori-na-judo`,
      },
      {
        name: "mouthguard",
        image: mouthguard,
        href: `${SHOP}/bojova-umeni/chranice-na-judo-a-aikido`,
      },
    ],
  },
  "jiu-jitsu": {
    href: `${SHOP}/bojova-umeni/brazilske-jiu-jitsu`,
    products: [
      { name: "jiuJitsuGi", image: jiuJitsuGi, href: `${SHOP}/bojova-umeni/gi` },
      { name: "rashguard", image: rashguard, href: `${SHOP}/mma/rashguardy` },
      {
        name: "mouthguard",
        image: mouthguard,
        href: `${SHOP}/bojova-umeni/chranice-na-brazilske-jiujitsu`,
      },
    ],
  },
  "thajsky-box": {
    href: `${SHOP}/muay-thai-kickbox`,
    products: [
      {
        name: "muayThaiGloves",
        image: boxingGloves,
        href: `${SHOP}/muay-thai-kickbox/rukavice-na-muay-thai-a-kickbox`,
      },
      {
        name: "muayThaiShinGuards",
        image: muayThaiShinGuards,
        href: `${SHOP}/muay-thai-kickbox/chranice-na-muay-thai-a-kickbox`,
      },
      {
        name: "muayThaiShorts",
        image: muayThaiShorts,
        href: `${SHOP}/muay-thai-kickbox/kratasy-na-muay-thai`,
      },
    ],
  },
} as const satisfies GearOffers
