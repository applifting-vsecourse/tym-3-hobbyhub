import badmintonRacket from "@/assets/gear/badminton-racket.svg"
import badmintonShoes from "@/assets/gear/badminton-shoes.svg"
import padelBalls from "@/assets/gear/padel-balls.svg"
import padelRacket from "@/assets/gear/padel-racket.svg"
import padelShoes from "@/assets/gear/padel-shoes.svg"
import pickleballNet from "@/assets/gear/pickleball-net.svg"
import pickleballPaddle from "@/assets/gear/pickleball-paddle.svg"
import pickleballs from "@/assets/gear/pickleballs.svg"
import racketBag from "@/assets/gear/racket-bag.svg"
import shuttlecocks from "@/assets/gear/shuttlecocks.svg"
import speedmintonSet from "@/assets/gear/speedminton-set.svg"
import squashBalls from "@/assets/gear/squash-balls.svg"
import squashRacket from "@/assets/gear/squash-racket.svg"
import squashShoes from "@/assets/gear/squash-shoes.svg"
import tableTennisBalls from "@/assets/gear/table-tennis-balls.svg"
import tableTennisBat from "@/assets/gear/table-tennis-bat.svg"
import tableTennisTable from "@/assets/gear/table-tennis-table.svg"
import tennisBalls from "@/assets/gear/tennis-balls.svg"
import tennisRacket from "@/assets/gear/tennis-racket.svg"
import tennisShoes from "@/assets/gear/tennis-shoes.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const racketSports = {
  tenis: {
    href: `${SHOP}/tenis`,
    products: [
      { name: "tennisRacket", image: tennisRacket, href: `${SHOP}/tenis/tenisove-rakety` },
      { name: "tennisBalls", image: tennisBalls, href: `${SHOP}/tenis/tenisove-mice` },
      { name: "tennisShoes", image: tennisShoes, href: `${SHOP}/tenis/tenisove-boty` },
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
  squash: {
    href: `${SHOP}/squash`,
    products: [
      { name: "squashRacket", image: squashRacket, href: `${SHOP}/squash/rakety-na-squash` },
      { name: "squashBalls", image: squashBalls, href: `${SHOP}/squash/micky-na-squash` },
      { name: "squashShoes", image: squashShoes, href: `${SHOP}/squash/boty-na-squash` },
    ],
  },
  padel: {
    href: `${SHOP}/padel`,
    products: [
      { name: "padelRacket", image: padelRacket, href: `${SHOP}/padel/rakety-na-padel` },
      { name: "padelBalls", image: padelBalls, href: `${SHOP}/padel/mice-na-padel` },
      { name: "padelShoes", image: padelShoes, href: `${SHOP}/padel/obuv-na-padel` },
    ],
  },
  pickleball: {
    href: `${SHOP}/pickleball`,
    products: [
      {
        name: "pickleballPaddle",
        image: pickleballPaddle,
        href: `${SHOP}/pickleball/rakety-na-pickleball`,
      },
      { name: "pickleballs", image: pickleballs, href: `${SHOP}/pickleball/micky-na-pickleball` },
      {
        name: "pickleballNet",
        image: pickleballNet,
        href: `${SHOP}/pickleball/site-na-pickleball`,
      },
    ],
  },
  speedminton: {
    href: `${SHOP}/raketove-sporty/crossminton`,
    products: [
      {
        name: "speedmintonSet",
        image: speedmintonSet,
        href: `${SHOP}/badminton/vybaveni-na-speed-badminton`,
      },
      {
        name: "badmintonShoes",
        image: badmintonShoes,
        href: `${SHOP}/badminton/badmintonova-obuv`,
      },
      {
        name: "racketBag",
        image: racketBag,
        href: `${SHOP}/badminton/badmintonove-tasky-batohy-obaly-na-raketu`,
      },
    ],
  },
} as const satisfies GearOffers
