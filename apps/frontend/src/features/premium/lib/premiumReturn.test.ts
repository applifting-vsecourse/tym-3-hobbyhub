import { afterEach, describe, expect, it } from "vitest"

import {
  clearPremiumReturn,
  hasPaid,
  peekPremiumReturn,
  rememberPremiumReturn,
  settlePremiumReturn,
} from "@/features/premium/lib/premiumReturn"

// The way back from paying for premium to the feature that offered it.

afterEach(() => {
  sessionStorage.clear()
})

describe("premiumReturn", () => {
  it("brings the user back to the page and the draft they left", () => {
    rememberPremiumReturn({ path: "/events/new", feature: "private", draft: { title: "Volejbal" } })

    expect(settlePremiumReturn("SUCCEEDED")).toEqual({ path: "/events/new", feature: "private" })
    expect(peekPremiumReturn("/events/new", "private")).toEqual({
      path: "/events/new",
      feature: "private",
      draft: { title: "Volejbal" },
      outcome: "SUCCEEDED",
    })
  })

  it("is for its own page and feature only", () => {
    rememberPremiumReturn({ path: "/events/e1", feature: "promote" })
    settlePremiumReturn("FAILED")

    expect(peekPremiumReturn("/events/e2", "promote")).toBeNull()
    expect(peekPremiumReturn("/events/e1", "private")).toBeNull()
    expect(peekPremiumReturn("/events/e1", "promote")).toMatchObject({ outcome: "FAILED" })
  })

  it("waits for the gateway: nothing to pick up while the user still pays", () => {
    rememberPremiumReturn({ path: "/events/e1", feature: "promote" })

    expect(peekPremiumReturn("/events/e1", "promote")).toBeNull()
  })

  it("is used once", () => {
    rememberPremiumReturn({ path: "/events/e1", feature: "promote" })
    settlePremiumReturn("SUCCEEDED")
    clearPremiumReturn()

    expect(peekPremiumReturn("/events/e1", "promote")).toBeNull()
  })

  it("stays on the page of premium for a payment not started from an offer", () => {
    expect(settlePremiumReturn("SUCCEEDED")).toBeNull()

    // A card change has no outcome to take back, and forgets any old way back.
    rememberPremiumReturn({ path: "/events/e1", feature: "promote" })
    expect(settlePremiumReturn(null)).toBeNull()
    expect(settlePremiumReturn("SUCCEEDED")).toBeNull()
  })

  // Only a path inside the app: never another site, however it is written.
  it.each(["https://evil.test/", "//evil.test/", "/\\evil.test/", "events/new"])(
    "never leads to %s",
    (path) => {
      sessionStorage.setItem(
        "hobbyhub.premiumReturn",
        JSON.stringify({ path, feature: "promote", outcome: "SUCCEEDED" }),
      )

      expect(settlePremiumReturn("SUCCEEDED")).toBeNull()
    },
  )

  it("counts a refund of a second payment as paid: premium is on either way", () => {
    expect(hasPaid("SUCCEEDED")).toBe(true)
    expect(hasPaid("REFUNDED")).toBe(true)
    expect(hasPaid("FAILED")).toBe(false)
    expect(hasPaid("CANCELLED")).toBe(false)
  })
})
