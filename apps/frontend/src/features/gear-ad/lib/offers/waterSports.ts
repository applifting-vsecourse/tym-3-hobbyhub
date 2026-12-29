import divingMask from "@/assets/gear/diving-mask.svg"
import fins from "@/assets/gear/fins.svg"
import kayakPaddle from "@/assets/gear/kayak-paddle.svg"
import lifeJacket from "@/assets/gear/life-jacket.svg"
import paddleboard from "@/assets/gear/paddleboard.svg"
import poolSlides from "@/assets/gear/pool-slides.svg"
import snorkel from "@/assets/gear/snorkel.svg"
import supPaddle from "@/assets/gear/sup-paddle.svg"
import swimCap from "@/assets/gear/swim-cap.svg"
import swimGoggles from "@/assets/gear/swim-goggles.svg"
import wakeboardBindings from "@/assets/gear/wakeboard-bindings.svg"
import wakeboard from "@/assets/gear/wakeboard.svg"
import waterPoloBall from "@/assets/gear/water-polo-ball.svg"
import waterPoloCap from "@/assets/gear/water-polo-cap.svg"
import waterPoloSwimsuit from "@/assets/gear/water-polo-swimsuit.svg"
import waterproofBarrel from "@/assets/gear/waterproof-barrel.svg"

import { SHOP, type GearOffers } from "@/features/gear-ad/lib/offers/shop"

export const waterSports = {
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
  paddleboard: {
    href: `${SHOP}/paddleboarding`,
    products: [
      { name: "paddleboard", image: paddleboard, href: `${SHOP}/paddleboarding/paddleboard` },
      { name: "supPaddle", image: supPaddle, href: `${SHOP}/paddleboarding/padla-na-paddleboardy` },
      {
        name: "lifeJacket",
        image: lifeJacket,
        href: `${SHOP}/paddleboarding/plovaci-vesty-na-paddleboard`,
      },
    ],
  },
  vodactvi: {
    href: `${SHOP}/vodacke-potreby`,
    products: [
      {
        name: "kayakPaddle",
        image: kayakPaddle,
        href: `${SHOP}/vodacke-potreby/vsechy-padla-na-kajak-a-kanoe`,
      },
      {
        name: "lifeJacket",
        image: lifeJacket,
        href: `${SHOP}/vodacke-potreby/plovaci-vesty-na-kajak`,
      },
      { name: "waterproofBarrel", image: waterproofBarrel, href: `${SHOP}/vodacke-potreby/barely` },
    ],
  },
  potapeni: {
    href: `${SHOP}/potapeni`,
    products: [
      { name: "divingMask", image: divingMask, href: `${SHOP}/potapeni/potapecske-masky` },
      { name: "fins", image: fins, href: `${SHOP}/potapeni/potapecske-ploutve` },
      { name: "snorkel", image: snorkel, href: `${SHOP}/potapeni/potapecske-snorchly` },
    ],
  },
  wakeboard: {
    href: `${SHOP}/wakeboarding-vodni-lyzovani-kluzaky-na-vodu`,
    products: [
      {
        name: "wakeboard",
        image: wakeboard,
        href: `${SHOP}/wakeboarding-vodni-lyzovani-kluzaky-na-vodu/wakeboardova-prkna`,
      },
      {
        name: "wakeboardBindings",
        image: wakeboardBindings,
        href: `${SHOP}/wakeboarding-vodni-lyzovani-kluzaky-na-vodu/wakeboardove-boty`,
      },
      {
        name: "lifeJacket",
        image: lifeJacket,
        href: `${SHOP}/wakeboarding-vodni-lyzovani-kluzaky-na-vodu/vesty-a-helmy-vodni-sporty`,
      },
    ],
  },
  "vodni-polo": {
    href: `${SHOP}/vodni-polo`,
    products: [
      {
        name: "waterPoloBall",
        image: waterPoloBall,
        href: `${SHOP}/vodni-polo/mice-na-vodni-polo`,
      },
      {
        name: "waterPoloCap",
        image: waterPoloCap,
        href: `${SHOP}/vodni-polo/cepice-na-vodni-polo`,
      },
      {
        name: "waterPoloSwimsuit",
        image: waterPoloSwimsuit,
        href: `${SHOP}/vodni-polo/plavky-na-vodni-polo`,
      },
    ],
  },
} as const satisfies GearOffers
