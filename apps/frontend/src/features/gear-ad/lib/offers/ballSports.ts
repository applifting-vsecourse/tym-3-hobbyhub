import baseballBat from "@/assets/gear/baseball-bat.svg"
import baseballGlove from "@/assets/gear/baseball-glove.svg"
import baseball from "@/assets/gear/baseball.svg"
import basketballJersey from "@/assets/gear/basketball-jersey.svg"
import basketballShoes from "@/assets/gear/basketball-shoes.svg"
import basketball from "@/assets/gear/basketball.svg"
import beachCap from "@/assets/gear/beach-cap.svg"
import beachVolleyballNet from "@/assets/gear/beach-volleyball-net.svg"
import beachVolleyball from "@/assets/gear/beach-volleyball.svg"
import courtShoes from "@/assets/gear/court-shoes.svg"
import floorballBalls from "@/assets/gear/floorball-balls.svg"
import floorballStick from "@/assets/gear/floorball-stick.svg"
import footballBoots from "@/assets/gear/football-boots.svg"
import football from "@/assets/gear/football.svg"
import footvolleyBall from "@/assets/gear/footvolley-ball.svg"
import frisbee from "@/assets/gear/frisbee.svg"
import futsalBall from "@/assets/gear/futsal-ball.svg"
import futsalShoes from "@/assets/gear/futsal-shoes.svg"
import handballShoes from "@/assets/gear/handball-shoes.svg"
import handball from "@/assets/gear/handball.svg"
import kneePads from "@/assets/gear/knee-pads.svg"
import rugbyBall from "@/assets/gear/rugby-ball.svg"
import runningShirt from "@/assets/gear/running-shirt.svg"
import scrumCap from "@/assets/gear/scrum-cap.svg"
import shinGuards from "@/assets/gear/shin-guards.svg"
import sportsShorts from "@/assets/gear/sports-shorts.svg"
import volleyballShoes from "@/assets/gear/volleyball-shoes.svg"
import volleyball from "@/assets/gear/volleyball.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const ballSports = {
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
  "beach-volejbal": {
    href: `${SHOP}/beachvolejbal`,
    products: [
      {
        name: "beachVolleyball",
        image: beachVolleyball,
        href: `${SHOP}/volejbal/beachvolejbalove-mice`,
      },
      {
        name: "beachVolleyballNet",
        image: beachVolleyballNet,
        href: `${SHOP}/volejbal/site-a-sady-na-beach-volejbal`,
      },
      { name: "beachCap", image: beachCap, href: `${SHOP}/volejbal/doplnky-na-beachvolejbal` },
    ],
  },
  futsal: {
    href: `${SHOP}/futsal`,
    products: [
      { name: "futsalBall", image: futsalBall, href: `${SHOP}/futsal/futsalove-mice` },
      { name: "futsalShoes", image: futsalShoes, href: `${SHOP}/futsal/futsalove-kopacky` },
      { name: "shinGuards", image: shinGuards, href: `${SHOP}/futsal/futsalove-chranice` },
    ],
  },
  hazena: {
    href: `${SHOP}/hazena`,
    products: [
      { name: "handball", image: handball, href: `${SHOP}/hazena/hazenkarske-mice` },
      { name: "handballShoes", image: handballShoes, href: `${SHOP}/hazena/hazenkarske-boty` },
      { name: "kneePads", image: kneePads, href: `${SHOP}/hazena/hazenkarske-chranice-kolen` },
    ],
  },
  nohejbal: {
    href: `${SHOP}/fotbal/nohejbalove-mice`,
    products: [
      { name: "footvolleyBall", image: footvolleyBall, href: `${SHOP}/fotbal/nohejbalove-mice` },
      { name: "futsalShoes", image: futsalShoes, href: `${SHOP}/futsal/futsalove-kopacky` },
      { name: "sportsShorts", image: sportsShorts, href: `${SHOP}/futsal/futsalove-kratasy` },
    ],
  },
  ragby: {
    href: `${SHOP}/ragby`,
    products: [
      { name: "rugbyBall", image: rugbyBall, href: `${SHOP}/ragby/mice-na-ragby` },
      { name: "footballBoots", image: footballBoots, href: `${SHOP}/fotbal/kopacky` },
      { name: "scrumCap", image: scrumCap, href: `${SHOP}/ragby/chranice-na-ragby` },
    ],
  },
  baseball: {
    href: `${SHOP}/baseball`,
    products: [
      { name: "baseballBat", image: baseballBat, href: `${SHOP}/baseball/baseballove-palky` },
      {
        name: "baseballGlove",
        image: baseballGlove,
        href: `${SHOP}/baseball/baseballove-rukavice`,
      },
      { name: "baseball", image: baseball, href: `${SHOP}/baseball/baseballove-micky` },
    ],
  },
  "ultimate-frisbee": {
    href: `${SHOP}/bumerangy-frisbee-a-vortex/ultimate-frisbee`,
    products: [
      {
        name: "frisbee",
        image: frisbee,
        href: `${SHOP}/bumerangy-frisbee-a-vortex/ultimate-frisbee`,
      },
      { name: "footballBoots", image: footballBoots, href: `${SHOP}/fotbal/kopacky` },
      { name: "runningShirt", image: runningShirt, href: `${SHOP}/beh/bezecka-tricka` },
    ],
  },
} as const satisfies GearOffers
