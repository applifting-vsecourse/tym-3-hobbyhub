import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { newEventSearchSchema } from "@/features/event/lib/eventsSearch"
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
  const newEventRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/events/new",
    validateSearch: newEventSearchSchema,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([detailRoute, newEventRoute]),
    history: createMemoryHistory({ initialEntries: [address] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  return {
    result,
    search: () => router.state.location.search,
    pathname: () => router.state.location.pathname,
    // Through the history, so the app's route types do not apply.
    goTo: (path: string) =>
      act(async () => {
        router.history.push(path)
        await router.load()
      }),
  }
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

    it.each([
      ["statistics", "premium.offers.statistics.returned"],
      ["watch", "premium.offers.watch.returned"],
    ] as const)("says that %s is there, with nothing to open", async (feature, message) => {
      payForPremium(feature, "SUCCEEDED")

      const { result, pathname } = await openDetail(PATH)

      expect(result.current).toMatchObject({ isPromotionOpen: false, isToppingOpen: false })
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(message, { id: "premium-return" })
      expect(pathname()).toBe(PATH)
    })

    it.each([
      ["watchMore", true],
      ["watch", false],
    ] as const)("after %s has the event watched: %s", async (feature, isWatchingPaid) => {
      payForPremium(feature, "SUCCEEDED")

      const { result } = await openDetail(PATH)

      expect(result.current.onPaidWatchingTaken !== undefined).toBe(isWatchingPaid)
    })

    it("has the event watched once", async () => {
      payForPremium("watchMore", "SUCCEEDED")
      const { result } = await openDetail(PATH)

      act(() => result.current.onPaidWatchingTaken?.())

      expect(result.current.onPaidWatchingTaken).toBeUndefined()
    })

    // The page stays mounted between two events.
    it.each([
      ["watchMore", "onPaidWatchingTaken"],
      ["promote", "isPromotionOpen"],
      ["top", "isToppingOpen"],
    ] as const)(
      "keeps %s to the event it was paid for, also after coming back",
      async (feature, key) => {
        payForPremium(feature, "SUCCEEDED")
        const { result, pathname, goTo } = await openDetail(PATH)
        expect(result.current[key]).toBeTruthy()

        await goTo("/events/e2")
        expect(pathname()).toBe("/events/e2")
        expect(result.current[key]).toBeFalsy()

        await goTo(PATH)
        expect(pathname()).toBe(PATH)
        expect(result.current[key]).toBeFalsy()
      },
    )

    it("goes on to the form of the repeated event", async () => {
      payForPremium("repeat", "SUCCEEDED")

      const { pathname, search } = await openDetail(PATH)

      await waitFor(() => expect(pathname()).toBe("/events/new"))
      expect(search()).toEqual({ repeat: "e1" })
    })

    it("stays on the event when the payment for repeating it failed", async () => {
      payForPremium("repeat", "FAILED")

      const { pathname } = await openDetail(PATH)

      expect(toast.error).toHaveBeenCalledOnce()
      expect(pathname()).toBe(PATH)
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
