import bikeBottle from "@/assets/gear/bike-bottle.svg"
import bikeGloves from "@/assets/gear/bike-gloves.svg"
import bikeHelmet from "@/assets/gear/bike-helmet.svg"
import bikeLights from "@/assets/gear/bike-lights.svg"
import headlamp from "@/assets/gear/headlamp.svg"
import inlineSkates from "@/assets/gear/inline-skates.svg"
import mountainBike from "@/assets/gear/mountain-bike.svg"
import nordicShoes from "@/assets/gear/nordic-shoes.svg"
import poleTips from "@/assets/gear/pole-tips.svg"
import protectivePads from "@/assets/gear/protective-pads.svg"
import runningShirt from "@/assets/gear/running-shirt.svg"
import runningShoes from "@/assets/gear/running-shoes.svg"
import skateHelmet from "@/assets/gear/skate-helmet.svg"
import sportsWatch from "@/assets/gear/sports-watch.svg"
import swimGoggles from "@/assets/gear/swim-goggles.svg"
import trekkingPoles from "@/assets/gear/trekking-poles.svg"
import trisuit from "@/assets/gear/trisuit.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const runningAndCycling = {
  beh: {
    href: `${SHOP}/beh`,
    products: [
      {
        name: "runningShoes",
        image: runningShoes,
        href: `${SHOP}/beh/bezecke-boty-a-doplnky-k-botam`,
      },
      { name: "runningShirt", image: runningShirt, href: `${SHOP}/beh/bezecka-tricka` },
      { name: "headlamp", image: headlamp, href: `${SHOP}/beh/bezecke-celovky-a-svitilny` },
    ],
  },
  cyklistika: {
    href: `${SHOP}/cyklistika`,
    products: [
      { name: "bikeHelmet", image: bikeHelmet, href: `${SHOP}/cyklistika/helmy-na-kolo` },
      { name: "bikeLights", image: bikeLights, href: `${SHOP}/cyklistika/svetla-na-kolo` },
      { name: "bikeBottle", image: bikeBottle, href: `${SHOP}/cyklistika/lahve-na-kolo` },
    ],
  },
  "horska-kola": {
    href: `${SHOP}/cyklistika/mtb-horska-kola`,
    products: [
      {
        name: "mountainBike",
        image: mountainBike,
        href: `${SHOP}/cyklistika/horska-kola-hardtail`,
      },
      { name: "bikeHelmet", image: bikeHelmet, href: `${SHOP}/cyklistika/helmy-na-kolo` },
      { name: "bikeGloves", image: bikeGloves, href: `${SHOP}/cyklistika/rukavice-na-kolo` },
    ],
  },
  "inline-brusleni": {
    href: `${SHOP}/koleckove-inline-brusleni`,
    products: [
      {
        name: "inlineSkates",
        image: inlineSkates,
        href: `${SHOP}/koleckove-inline-brusleni/inline-brusle`,
      },
      {
        name: "skateHelmet",
        image: skateHelmet,
        href: `${SHOP}/koleckove-inline-brusleni/helmy-na-koleckove-brusle`,
      },
      {
        name: "protectivePads",
        image: protectivePads,
        href: `${SHOP}/koleckove-inline-brusleni/chranice-na-koleckove-brusle`,
      },
    ],
  },
  "nordic-walking": {
    href: `${SHOP}/nordic-walking`,
    products: [
      {
        name: "nordicPoles",
        image: trekkingPoles,
        href: `${SHOP}/nordic-walking/hole-nordic-walking`,
      },
      {
        name: "nordicShoes",
        image: nordicShoes,
        href: `${SHOP}/nordic-walking/boty-na-nordic-walking`,
      },
      { name: "poleTips", image: poleTips, href: `${SHOP}/nordic-walking/patky-na-hole` },
    ],
  },
  triatlon: {
    href: `${SHOP}/triatlon-swimrun`,
    products: [
      { name: "trisuit", image: trisuit, href: `${SHOP}/triatlon-swimrun/triatlonove-kombinezy` },
      { name: "swimGoggles", image: swimGoggles, href: `${SHOP}/plavani/plavecke-bryle` },
      {
        name: "sportsWatch",
        image: sportsWatch,
        href: `${SHOP}/triatlon-swimrun/triatlonove-gps-hodinky`,
      },
    ],
  },
} as const satisfies GearOffers
