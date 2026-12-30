import bladeGuards from "@/assets/gear/blade-guards.svg"
import crossCountryBoots from "@/assets/gear/cross-country-boots.svg"
import crossCountryPoles from "@/assets/gear/cross-country-poles.svg"
import crossCountrySkis from "@/assets/gear/cross-country-skis.svg"
import danceLeggings from "@/assets/gear/dance-leggings.svg"
import figureSkates from "@/assets/gear/figure-skates.svg"
import hockeyHelmet from "@/assets/gear/hockey-helmet.svg"
import hockeySkates from "@/assets/gear/hockey-skates.svg"
import hockeyStick from "@/assets/gear/hockey-stick.svg"
import iceSkates from "@/assets/gear/ice-skates.svg"
import skateHelmet from "@/assets/gear/skate-helmet.svg"
import skiBoots from "@/assets/gear/ski-boots.svg"
import skiHelmet from "@/assets/gear/ski-helmet.svg"
import skis from "@/assets/gear/skis.svg"
import snowboardBindings from "@/assets/gear/snowboard-bindings.svg"
import snowboardBoots from "@/assets/gear/snowboard-boots.svg"
import snowboard from "@/assets/gear/snowboard.svg"
import touringBoots from "@/assets/gear/touring-boots.svg"
import touringPoles from "@/assets/gear/touring-poles.svg"
import touringSkis from "@/assets/gear/touring-skis.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const winterSports = {
  lyzovani: {
    href: `${SHOP}/zimni-sporty/lyzarske-vybaveni`,
    products: [
      { name: "skis", image: skis, href: `${SHOP}/zimni-sporty/lyze` },
      { name: "skiBoots", image: skiBoots, href: `${SHOP}/zimni-sporty/lyzarske-boty` },
      {
        name: "skiHelmet",
        image: skiHelmet,
        href: `${SHOP}/zimni-sporty/lyzarske-a-snowboardove-helmy`,
      },
    ],
  },
  brusleni: {
    href: `${SHOP}/ledni-brusleni-a-krasobrusleni/ledni-brusleni`,
    products: [
      {
        name: "iceSkates",
        image: iceSkates,
        href: `${SHOP}/ledni-brusleni-a-krasobrusleni/ledni-brusle-pro-dospele`,
      },
      {
        name: "skateHelmet",
        image: skateHelmet,
        href: `${SHOP}/ledni-brusleni-a-krasobrusleni/helmy-a-chranice`,
      },
      {
        name: "bladeGuards",
        image: bladeGuards,
        href: `${SHOP}/ledni-brusleni-a-krasobrusleni/prislusenstvi-na-ledni-brusleni`,
      },
    ],
  },
  bezky: {
    href: `${SHOP}/zimni-sporty/bezecke-lyzovani`,
    products: [
      { name: "crossCountrySkis", image: crossCountrySkis, href: `${SHOP}/zimni-sporty/bezky` },
      {
        name: "crossCountryBoots",
        image: crossCountryBoots,
        href: `${SHOP}/zimni-sporty/boty-na-bezky`,
      },
      {
        name: "crossCountryPoles",
        image: crossCountryPoles,
        href: `${SHOP}/zimni-sporty/hulky-na-bezky`,
      },
    ],
  },
  snowboarding: {
    href: `${SHOP}/zimni-sporty/snowboardove-vybaveni`,
    products: [
      { name: "snowboard", image: snowboard, href: `${SHOP}/zimni-sporty/snowboardy` },
      {
        name: "snowboardBoots",
        image: snowboardBoots,
        href: `${SHOP}/zimni-sporty/snowboardove-boty`,
      },
      {
        name: "snowboardBindings",
        image: snowboardBindings,
        href: `${SHOP}/zimni-sporty/snowboardove-vazani`,
      },
    ],
  },
  skialpinismus: {
    href: `${SHOP}/zimni-sporty/skialpinismus`,
    products: [
      { name: "touringSkis", image: touringSkis, href: `${SHOP}/zimni-sporty/skialpy` },
      { name: "touringBoots", image: touringBoots, href: `${SHOP}/zimni-sporty/skialpove-boty` },
      { name: "touringPoles", image: touringPoles, href: `${SHOP}/zimni-sporty/skialpove-hulky` },
    ],
  },
  "ledni-hokej": {
    href: `${SHOP}/ledni-hokej`,
    products: [
      { name: "hockeySkates", image: hockeySkates, href: `${SHOP}/ledni-hokej/hokejove-brusle` },
      { name: "hockeyStick", image: hockeyStick, href: `${SHOP}/ledni-hokej/hokejky` },
      { name: "hockeyHelmet", image: hockeyHelmet, href: `${SHOP}/ledni-hokej/hokejove-helmy` },
    ],
  },
  krasobrusleni: {
    href: `${SHOP}/ledni-brusleni-a-krasobrusleni/krasobrusleni`,
    products: [
      {
        name: "figureSkates",
        image: figureSkates,
        href: `${SHOP}/ledni-brusleni-a-krasobrusleni/brusle-na-krasobrusleni`,
      },
      {
        name: "skatingLeggings",
        image: danceLeggings,
        href: `${SHOP}/ledni-brusleni-a-krasobrusleni/obleceni-na-krasobrusleni`,
      },
      {
        name: "bladeGuards",
        image: bladeGuards,
        href: `${SHOP}/ledni-brusleni-a-krasobrusleni/prislusenstvi-na-krasobrusleni`,
      },
    ],
  },
} as const satisfies GearOffers
