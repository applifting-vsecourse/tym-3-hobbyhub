import { describe, expect, it } from "vitest"

import { GEAR_ACTIVITIES, gearOfferOf } from "@/features/gear-ad/lib/gearOffers"

describe("gearOfferOf", () => {
  it("has an offer for every sport that needs gear", () => {
    expect([...GEAR_ACTIVITIES].sort()).toEqual(
      [
        "badminton",
        "basketbal",
        "beh",
        "cviceni",
        "cyklistika",
        "florbal",
        "fotbal",
        "plavani",
        "stolni-tenis",
        "tenis",
        "turistika",
        "volejbal",
      ].sort(),
    )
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
      expect(url.search).toBe("")
    }
  })

  it.each(["sachy", "deskove-hry", "lan-party", "ostatni", "futsal", "neznama", "toString"])(
    "has none for %s",
    (icon) => {
      expect(gearOfferOf(icon)).toBeNull()
    },
  )
})
