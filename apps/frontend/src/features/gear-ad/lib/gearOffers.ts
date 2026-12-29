import backpack from "@/assets/gear/backpack.svg"
import badmintonRacket from "@/assets/gear/badminton-racket.svg"
import badmintonShoes from "@/assets/gear/badminton-shoes.svg"
import basketballJersey from "@/assets/gear/basketball-jersey.svg"
import basketballShoes from "@/assets/gear/basketball-shoes.svg"
import basketball from "@/assets/gear/basketball.svg"
import bikeBottle from "@/assets/gear/bike-bottle.svg"
import bikeHelmet from "@/assets/gear/bike-helmet.svg"
import bikeLights from "@/assets/gear/bike-lights.svg"
import courtShoes from "@/assets/gear/court-shoes.svg"
import dumbbells from "@/assets/gear/dumbbells.svg"
import exerciseMat from "@/assets/gear/exercise-mat.svg"
import floorballBalls from "@/assets/gear/floorball-balls.svg"
import floorballStick from "@/assets/gear/floorball-stick.svg"
import footballBoots from "@/assets/gear/football-boots.svg"
import football from "@/assets/gear/football.svg"
import headlamp from "@/assets/gear/headlamp.svg"
import hikingBoots from "@/assets/gear/hiking-boots.svg"
import kneePads from "@/assets/gear/knee-pads.svg"
import poolSlides from "@/assets/gear/pool-slides.svg"
import resistanceBands from "@/assets/gear/resistance-bands.svg"
import runningShirt from "@/assets/gear/running-shirt.svg"
import runningShoes from "@/assets/gear/running-shoes.svg"
import shinGuards from "@/assets/gear/shin-guards.svg"
import shuttlecocks from "@/assets/gear/shuttlecocks.svg"
import swimCap from "@/assets/gear/swim-cap.svg"
import swimGoggles from "@/assets/gear/swim-goggles.svg"
import tableTennisBalls from "@/assets/gear/table-tennis-balls.svg"
import tableTennisBat from "@/assets/gear/table-tennis-bat.svg"
import tableTennisTable from "@/assets/gear/table-tennis-table.svg"
import tennisBalls from "@/assets/gear/tennis-balls.svg"
import tennisRacket from "@/assets/gear/tennis-racket.svg"
import tennisShoes from "@/assets/gear/tennis-shoes.svg"
import trekkingPoles from "@/assets/gear/trekking-poles.svg"
import volleyballShoes from "@/assets/gear/volleyball-shoes.svg"
import volleyball from "@/assets/gear/volleyball.svg"
import type { ACTIVITIES } from "@/components/hobbyhub/activity/ActivityIcon"

// Plain categories of the public shop: no tracking parameters, nothing about
// the person who clicks.
const SHOP = "https://www.decathlon.cz/vsechny-sporty"

/**
 * The gear offered at an event, by `activity.icon`. `name` is the key of the
 * product's name in `gearAd.products`. An activity that is not here has no ad.
 */
const OFFERS = {
  florbal: {
    href: `${SHOP}/florbal`,
    products: [
      { name: "floorballStick", image: floorballStick, href: `${SHOP}/florbal/florbalove-hole` },
      { name: "floorballBalls", image: floorballBalls, href: `${SHOP}/florbal/florbalove-micky` },
      { name: "courtShoes", image: courtShoes, href: `${SHOP}/florbal/boty-na-florbal` },
    ],
  },
  volejbal: {
    href: `${SHOP}/volejbal`,
    products: [
      { name: "volleyball", image: volleyball, href: `${SHOP}/volejbal/volejbalove-mice` },
      {
        name: "kneePads",
        image: kneePads,
        href: `${SHOP}/volejbal/volejbalove-chranice-na-kolena`,
      },
      {
        name: "volleyballShoes",
        image: volleyballShoes,
        href: `${SHOP}/volejbal/volejbalove-boty`,
      },
    ],
  },
  tenis: {
    href: `${SHOP}/tenis`,
    products: [
      { name: "tennisRacket", image: tennisRacket, href: `${SHOP}/tenis/tenisove-rakety` },
      { name: "tennisBalls", image: tennisBalls, href: `${SHOP}/tenis/tenisove-mice` },
      { name: "tennisShoes", image: tennisShoes, href: `${SHOP}/tenis/tenisove-boty` },
    ],
  },
  fotbal: {
    href: `${SHOP}/fotbal`,
    products: [
      { name: "football", image: football, href: `${SHOP}/fotbal/fotbalove-mice` },
      { name: "footballBoots", image: footballBoots, href: `${SHOP}/fotbal/kopacky` },
      { name: "shinGuards", image: shinGuards, href: `${SHOP}/fotbal/fotbalove-chranice` },
    ],
  },
  basketbal: {
    href: `${SHOP}/basketbal`,
    products: [
      { name: "basketball", image: basketball, href: `${SHOP}/basketbal/basketbalove-mice` },
      {
        name: "basketballShoes",
        image: basketballShoes,
        href: `${SHOP}/basketbal/basketbalove-boty`,
      },
      {
        name: "basketballJersey",
        image: basketballJersey,
        href: `${SHOP}/basketbal/basketbalove-dresy`,
      },
    ],
  },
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
  plavani: {
    href: `${SHOP}/plavani`,
    products: [
      { name: "swimCap", image: swimCap, href: `${SHOP}/plavani/plavecke-cepice-do-bazenu` },
      { name: "swimGoggles", image: swimGoggles, href: `${SHOP}/plavani/plavecke-bryle` },
      {
        name: "poolSlides",
        image: poolSlides,
        href: `${SHOP}/plavani/gumove-pantofle-a-zabky-do-bazenu`,
      },
    ],
  },
  "stolni-tenis": {
    href: `${SHOP}/stolni-tenis-pingpong`,
    products: [
      {
        name: "tableTennisBat",
        image: tableTennisBat,
        href: `${SHOP}/stolni-tenis-pingpong/palky-na-stolni-tenis`,
      },
      {
        name: "tableTennisBalls",
        image: tableTennisBalls,
        href: `${SHOP}/stolni-tenis-pingpong/micky-na-stolni-tenis`,
      },
      {
        name: "tableTennisTable",
        image: tableTennisTable,
        href: `${SHOP}/stolni-tenis-pingpong/pingpongove-stoly`,
      },
    ],
  },
  badminton: {
    href: `${SHOP}/badminton`,
    products: [
      {
        name: "badmintonRacket",
        image: badmintonRacket,
        href: `${SHOP}/badminton/rakety-badminton`,
      },
      { name: "shuttlecocks", image: shuttlecocks, href: `${SHOP}/badminton/badmintonove-micky` },
      {
        name: "badmintonShoes",
        image: badmintonShoes,
        href: `${SHOP}/badminton/badmintonova-obuv`,
      },
    ],
  },
  turistika: {
    href: `${SHOP}/turistika`,
    products: [
      { name: "backpack", image: backpack, href: `${SHOP}/turistika/turisticke-batohy-a-krosny` },
      { name: "hikingBoots", image: hikingBoots, href: `${SHOP}/turistika/turisticke-boty` },
      { name: "trekkingPoles", image: trekkingPoles, href: `${SHOP}/turistika/trekove-hole` },
    ],
  },
  cviceni: {
    href: `${SHOP}/fitness`,
    products: [
      { name: "exerciseMat", image: exerciseMat, href: `${SHOP}/fitness/podlozky-na-cviceni` },
      { name: "dumbbells", image: dumbbells, href: `${SHOP}/fitness/cinky` },
      { name: "resistanceBands", image: resistanceBands, href: `${SHOP}/fitness/posilovaci-gumy` },
    ],
  },
} as const satisfies Partial<
  Record<
    keyof typeof ACTIVITIES,
    { href: string; products: readonly { name: string; image: string; href: string }[] }
  >
>

export type GearActivity = keyof typeof OFFERS

export const GEAR_ACTIVITIES = Object.keys(OFFERS) as GearActivity[]

export type GearOffer = {
  activity: GearActivity
  /** The shop's whole category for the activity. */
  href: string
  products: readonly (typeof OFFERS)[GearActivity]["products"][number][]
}

const isGearActivity = (icon: string): icon is GearActivity => Object.hasOwn(OFFERS, icon)

/** Null for an activity without an offer, including one the app does not know. */
export const gearOfferOf = (activityIcon: string): GearOffer | null =>
  isGearActivity(activityIcon) ? { activity: activityIcon, ...OFFERS[activityIcon] } : null
