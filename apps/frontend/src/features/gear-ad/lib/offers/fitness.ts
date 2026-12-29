import barbell from "@/assets/gear/barbell.svg"
import dumbbells from "@/assets/gear/dumbbells.svg"
import exerciseBall from "@/assets/gear/exercise-ball.svg"
import exerciseMat from "@/assets/gear/exercise-mat.svg"
import gymGloves from "@/assets/gear/gym-gloves.svg"
import kettlebell from "@/assets/gear/kettlebell.svg"
import pilatesRing from "@/assets/gear/pilates-ring.svg"
import pullUpBar from "@/assets/gear/pull-up-bar.svg"
import resistanceBands from "@/assets/gear/resistance-bands.svg"
import skippingRope from "@/assets/gear/skipping-rope.svg"
import yogaBlock from "@/assets/gear/yoga-block.svg"
import yogaBolster from "@/assets/gear/yoga-bolster.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const fitness = {
  cviceni: {
    href: `${SHOP}/fitness`,
    products: [
      { name: "exerciseMat", image: exerciseMat, href: `${SHOP}/fitness/podlozky-na-cviceni` },
      { name: "dumbbells", image: dumbbells, href: `${SHOP}/fitness/cinky` },
      { name: "resistanceBands", image: resistanceBands, href: `${SHOP}/fitness/posilovaci-gumy` },
    ],
  },
  posilovna: {
    href: `${SHOP}/fitness/posilovani-a-kruhovy-trenink`,
    products: [
      { name: "dumbbells", image: dumbbells, href: `${SHOP}/fitness/cinky` },
      { name: "barbell", image: barbell, href: `${SHOP}/fitness/tyce-a-zavazi` },
      {
        name: "gymGloves",
        image: gymGloves,
        href: `${SHOP}/fitness/rukavice-bandaze-a-opasky-na-posilovani`,
      },
    ],
  },
  joga: {
    href: `${SHOP}/joga`,
    products: [
      { name: "yogaMat", image: exerciseMat, href: `${SHOP}/joga/jogamatky` },
      { name: "yogaBlock", image: yogaBlock, href: `${SHOP}/joga/bloky-na-jogu` },
      { name: "yogaBolster", image: yogaBolster, href: `${SHOP}/joga/bolstery` },
    ],
  },
  pilates: {
    href: `${SHOP}/pilates`,
    products: [
      {
        name: "pilatesMat",
        image: exerciseMat,
        href: `${SHOP}/pilates/vsechny-podlozky-na-pilates`,
      },
      { name: "pilatesRing", image: pilatesRing, href: `${SHOP}/pilates/kruhy-na-pilates` },
      { name: "exerciseBall", image: exerciseBall, href: `${SHOP}/pilates/gymnasticke-mice` },
    ],
  },
  crossfit: {
    href: `${SHOP}/fitness/posilovani-a-kruhovy-trenink`,
    products: [
      { name: "kettlebell", image: kettlebell, href: `${SHOP}/fitness/kettlebelly-a-medicinbaly` },
      { name: "barbell", image: barbell, href: `${SHOP}/fitness/tyce-a-zavazi` },
      { name: "skippingRope", image: skippingRope, href: `${SHOP}/fitness/svihadla` },
    ],
  },
  kalistenika: {
    href: `${SHOP}/fitness/posilovani-a-kruhovy-trenink`,
    products: [
      { name: "pullUpBar", image: pullUpBar, href: `${SHOP}/fitness/hrazdy-a-bradla` },
      { name: "resistanceBands", image: resistanceBands, href: `${SHOP}/fitness/posilovaci-gumy` },
      {
        name: "gymGloves",
        image: gymGloves,
        href: `${SHOP}/fitness/rukavice-bandaze-a-opasky-na-posilovani`,
      },
    ],
  },
  "kruhovy-trenink": {
    href: `${SHOP}/fitness/posilovani-a-kruhovy-trenink`,
    products: [
      { name: "kettlebell", image: kettlebell, href: `${SHOP}/fitness/kettlebelly-a-medicinbaly` },
      { name: "skippingRope", image: skippingRope, href: `${SHOP}/fitness/svihadla` },
      { name: "exerciseMat", image: exerciseMat, href: `${SHOP}/fitness/podlozky-na-cviceni` },
    ],
  },
} as const satisfies GearOffers
