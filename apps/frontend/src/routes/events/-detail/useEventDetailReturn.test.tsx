import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  peekPremiumReturn,
  rememberPremiumReturn,
  settlePremiumReturn,
  type PremiumOfferFeature,
} from "@/features/premium/lib/premiumReturn"

import { eventDetailSearchSchema } from "./eventDetailSearch"
import { useEventDetailReturn } from "./useEventDetailReturn"

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))
vi.mock("react-i18next", () => {
  const t = (key: string) => key
  return { useTranslation: () => ({ t }) }
})

const PATH = "/events/e1"

// The hook reads the route by its id, so the test router has one of the same.
async function openDetail(address: string, { canOfferTopping = false } = {}) {
  const result = { current: null as unknown as ReturnType<typeof useEventDetailReturn> }
  function DetailPage() {
    result.current = useEventDetailReturn({ canOfferTopping })
    return null
  }
  const rootRoute = createRootRoute()
  const detailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/events/$eventId",
    validateSearch: eventDetailSearchSchema,
    component: DetailPage,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([detailRoute]),
    history: createMemoryHistory({ initialEntries: [address] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  return { result, search: () => router.state.location.search }
}

const payForPremium = (
  feature: PremiumOfferFeature,
  outcome: Parameters<typeof settlePremiumReturn>[0],
  path = PATH,
) => {
  rememberPremiumReturn({ path, feature })
  settlePremiumReturn(outcome)
}

beforeEach(() => {
  sessionStorage.clear()
  vi.clearAllMocks()
})

describe("useEventDetailReturn", () => {
  it("opens nothing and says nothing on a plain visit", async () => {
    const { result } = await openDetail(PATH)

    expect(result.current).toMatchObject({
      toppingCheckout: undefined,
      promotionCheckout: undefined,
      isPromotionOpen: false,
      isToppingOpen: false,
    })
    expect(toast).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
  })

  describe("the topping offer after creating the event", () => {
    it("is open until it was shown, and the invite link stays", async () => {
      const { result, search } = await openDetail(`${PATH}?top=true&invite=abc`)
      expect(result.current.isToppingOpen).toBe(true)

      result.current.dropToppingOffer()

      await waitFor(() => expect(result.current.isToppingOpen).toBe(false))
      expect(search()).toEqual({ invite: "abc" })
    })

    it("goes from the address by itself for someone without premium", async () => {
      const { result, search } = await openDetail(`${PATH}?top=true&invite=abc`, {
        canOfferTopping: true,
      })

      await waitFor(() => expect(search()).toEqual({ invite: "abc" }))
      expect(result.current.isToppingOpen).toBe(false)
    })
  })

  describe("the result of a payment for the event", () => {
    it("belongs to the topping unless the address says otherwise", async () => {
      const { result } = await openDetail(`${PATH}?checkout=signed`)

      expect(result.current.toppingCheckout).toBe("signed")
      expect(result.current.promotionCheckout).toBeUndefined()
    })

    it("belongs to the promotion with pay=promotion", async () => {
      const { result } = await openDetail(`${PATH}?checkout=signed&pay=promotion`)

      expect(result.current.toppingCheckout).toBeUndefined()
      expect(result.current.promotionCheckout).toBe("signed")
    })

    it("goes from the address once handled, and the invite link stays", async () => {
      const { result, search } = await openDetail(
        `${PATH}?checkout=signed&pay=promotion&invite=abc`,
      )

      result.current.dropCheckout()

      await waitFor(() => expect(search()).toEqual({ invite: "abc" }))
      expect(result.current.promotionCheckout).toBeUndefined()
    })
  })

  describe("back from paying for premium", () => {
    it.each([
      ["promote", "eventPromotion.offer.returned", { isPromotionOpen: true, isToppingOpen: false }],
      ["top", "eventTopping.offer.returned", { isPromotionOpen: false, isToppingOpen: true }],
    ] as const)("opens %s and says so once", async (feature, message, opened) => {
      payForPremium(feature, "SUCCEEDED")

      const { result } = await openDetail(PATH)

      expect(result.current).toMatchObject(opened)
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(message, { id: "premium-return" })
      expect(peekPremiumReturn(PATH, feature)).toBeNull()
    })

    it("opens nothing after a cancelled payment", async () => {
      payForPremium("top", "CANCELLED")

      const { result } = await openDetail(PATH)

      expect(result.current.isToppingOpen).toBe(false)
      expect(toast).toHaveBeenCalledExactlyOnceWith("premium.featureOffer.returned.cancelled", {
        id: "premium-return",
      })
    })

    it("opens nothing after a failed payment", async () => {
      payForPremium("promote", "FAILED")

      const { result } = await openDetail(PATH)

      expect(result.current.isPromotionOpen).toBe(false)
      expect(toast.error).toHaveBeenCalledExactlyOnceWith("premium.featureOffer.returned.failed", {
        id: "premium-return",
      })
    })

    it("leaves a payment that started on another event alone", async () => {
      payForPremium("top", "SUCCEEDED", "/events/e2")

      const { result } = await openDetail(PATH)

      expect(result.current.isToppingOpen).toBe(false)
      expect(toast.success).not.toHaveBeenCalled()
      expect(peekPremiumReturn("/events/e2", "top")).not.toBeNull()
    })
  })
})
