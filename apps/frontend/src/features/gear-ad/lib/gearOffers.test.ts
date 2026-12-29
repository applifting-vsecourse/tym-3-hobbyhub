import { describe, expect, it } from "vitest"

import { ALL_ACTIVITY_KEYS } from "@/components/hobbyhub/activity/ActivityIcon"
import cs from "@/i18n/locales/cs/common.json"
import en from "@/i18n/locales/en/common.json"

import { GEAR_ACTIVITIES, gearOfferOf } from "@/features/gear-ad/lib/gearOffers"

const WITHOUT_GEAR = [
  "airsoft",
  "bridz",
  "deskove-hry",
  "geocaching",
  "go",
  "karetni-hry",
  "konzolove-hry",
  "lan-party",
  "larp",
  "laser-game",
  "marias",
  "ostatni",
  "paintball",
  "pub-kviz",
  "retro-hrani",
  "sachy",
  "sifrovacky",
  "stolni-rpg",
  "strategie",
  "tymove-esporty",
  "unikove-hry",
  "vr-hry",
  "wargaming",
  "zavodni-simulatory",
]

// Sports that need gear, but the shop has no page with gear that belongs to them.
const NOT_SOLD = ["bowling", "curling", "krav-maga", "kuzelky", "serm", "veslovani"]

describe("gearOfferOf", () => {
  it("has an offer for every activity except the listed ones", () => {
    const withoutOffer = ALL_ACTIVITY_KEYS.filter((activity) => gearOfferOf(activity) === null)

    expect(WITHOUT_GEAR).toHaveLength(24)
    expect(withoutOffer.sort()).toEqual([...WITHOUT_GEAR, ...NOT_SOLD].sort())
  })

  it.each(GEAR_ACTIVITIES)("offers three different products for %s", (activity) => {
    const offer = gearOfferOf(activity)

    expect(offer?.activity).toBe(activity)
    for (const field of ["name", "image", "href"] as const) {
      expect(new Set(offer?.products.map((product) => product[field])).size).toBe(3)
    }
  })

  it.each(GEAR_ACTIVITIES)("links %s to plain shop categories, without parameters", (activity) => {
    const offer = gearOfferOf(activity)

    for (const href of [offer?.href, ...(offer?.products.map((product) => product.href) ?? [])]) {
      const url = new URL(href ?? "")
      expect(url.origin).toBe("https://www.decathlon.cz")
      expect(url.pathname).toMatch(/^\/vsechny-sporty\/[a-z0-9/-]+$/)
      expect(url.search).toBe("")
    }
  })

  it.each(GEAR_ACTIVITIES)("names %s and its products in both languages", (activity) => {
    for (const { gearAd } of [cs, en]) {
      expect(gearAd.activity[activity]).toBeTruthy()
      for (const { name } of gearOfferOf(activity)?.products ?? []) {
        expect(gearAd.products[name]).toBeTruthy()
      }
    }
  })

  it.each(["neznama", "toString"])("has none for %s, which the app does not know", (icon) => {
    expect(gearOfferOf(icon)).toBeNull()
  })
})
