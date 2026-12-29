import archeryTarget from "@/assets/gear/archery-target.svg"
import arrows from "@/assets/gear/arrows.svg"
import billiardBalls from "@/assets/gear/billiard-balls.svg"
import billiardCue from "@/assets/gear/billiard-cue.svg"
import billiardTable from "@/assets/gear/billiard-table.svg"
import bow from "@/assets/gear/bow.svg"
import dartFlights from "@/assets/gear/dart-flights.svg"
import dartboard from "@/assets/gear/dartboard.svg"
import darts from "@/assets/gear/darts.svg"
import discgolfBasket from "@/assets/gear/discgolf-basket.svg"
import discgolfDisc from "@/assets/gear/discgolf-disc.svg"
import discgolfPutter from "@/assets/gear/discgolf-putter.svg"
import earProtection from "@/assets/gear/ear-protection.svg"
import golfBag from "@/assets/gear/golf-bag.svg"
import golfBalls from "@/assets/gear/golf-balls.svg"
import golfClubs from "@/assets/gear/golf-clubs.svg"
import measuringTape from "@/assets/gear/measuring-tape.svg"
import petanqueBalls from "@/assets/gear/petanque-balls.svg"
import petanqueJack from "@/assets/gear/petanque-jack.svg"
import shootingGlasses from "@/assets/gear/shooting-glasses.svg"
import shootingTargets from "@/assets/gear/shooting-targets.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const precisionSports = {
  golf: {
    href: `${SHOP}/golf`,
    products: [
      { name: "golfClubs", image: golfClubs, href: `${SHOP}/golf/golfove-hole-a-sety` },
      { name: "golfBalls", image: golfBalls, href: `${SHOP}/golf/golfove-micky` },
      { name: "golfBag", image: golfBag, href: `${SHOP}/golf/golfove-bagy` },
    ],
  },
  lukostrelba: {
    href: `${SHOP}/lukostrelba`,
    products: [
      { name: "bow", image: bow, href: `${SHOP}/lukostrelba/luky` },
      { name: "arrows", image: arrows, href: `${SHOP}/lukostrelba/sipy` },
      {
        name: "archeryTarget",
        image: archeryTarget,
        href: `${SHOP}/lukostrelba/terce-na-lukostrelbu`,
      },
    ],
  },
  sipky: {
    href: `${SHOP}/sipky`,
    products: [
      { name: "dartboard", image: dartboard, href: `${SHOP}/sipky/terce` },
      { name: "darts", image: darts, href: `${SHOP}/sipky/sipky` },
      { name: "dartFlights", image: dartFlights, href: `${SHOP}/sipky/letky` },
    ],
  },
  kulecnik: {
    href: `${SHOP}/biliard-a-kulecnik`,
    products: [
      {
        name: "billiardCue",
        image: billiardCue,
        href: `${SHOP}/biliard-a-kulecnik/taga-na-billiard-a-kulecnik`,
      },
      {
        name: "billiardBalls",
        image: billiardBalls,
        href: `${SHOP}/biliard-a-kulecnik/koule-na-kulecnik`,
      },
      {
        name: "billiardTable",
        image: billiardTable,
        href: `${SHOP}/biliard-a-kulecnik/stoly-na-billiard-a-kulecnik`,
      },
    ],
  },
  petanque: {
    href: `${SHOP}/petanque`,
    products: [
      { name: "petanqueBalls", image: petanqueBalls, href: `${SHOP}/petanque/koule-na-petanque` },
      { name: "petanqueJack", image: petanqueJack, href: `${SHOP}/petanque/kosonky-na-petanque` },
      { name: "measuringTape", image: measuringTape, href: `${SHOP}/petanque/metry-na-petanque` },
    ],
  },
  discgolf: {
    href: `${SHOP}/discgolf`,
    products: [
      { name: "discgolfDisc", image: discgolfDisc, href: `${SHOP}/discgolf/disky-na-discgolf` },
      {
        name: "discgolfPutter",
        image: discgolfPutter,
        href: `${SHOP}/discgolf/discgolfove-puttery`,
      },
      { name: "discgolfBasket", image: discgolfBasket, href: `${SHOP}/discgolf/tasky-na-discgolf` },
    ],
  },
  "sportovni-strelba": {
    href: `${SHOP}/myslivost/doplnky-pro-strelbu`,
    products: [
      {
        name: "earProtection",
        image: earProtection,
        href: `${SHOP}/myslivost/strelecka-sluchatka`,
      },
      {
        name: "shootingGlasses",
        image: shootingGlasses,
        href: `${SHOP}/myslivost/ochranne-bryle-a-krytky-na-oko`,
      },
      {
        name: "shootingTargets",
        image: shootingTargets,
        href: `${SHOP}/myslivost/terce-a-zaslepky-na-terce`,
      },
    ],
  },
} as const satisfies GearOffers
