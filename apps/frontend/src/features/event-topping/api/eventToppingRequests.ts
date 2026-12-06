import { queryOptions } from "@tanstack/react-query"

import { api, HTTPError } from "@/lib/api-client"

import { eventToppingKeys } from "@/features/event-topping/api/eventToppingKeys"
import {
  toppingAllowanceSchema,
  toppingCheckoutCompletionSchema,
  toppingCheckoutSchema,
  toppingOverviewSchema,
  toppingRefusalSchema,
  type ToppingViolation,
} from "@/features/event-topping/api/eventToppingSchemas"

/** The server refused to top the event for a reason the sheet can explain. */
export class ToppingRefusedError extends Error {
  constructor(readonly violations: ToppingViolation[]) {
    super(violations.join(", "))
    this.name = "ToppingRefusedError"
  }
}

export const getMyToppings = async () =>
  toppingOverviewSchema.parse(await api.get("event-toppings/mine").json())

// A refusal the sheet can explain becomes a ToppingRefusedError.
const withRefusals = async <T>(request: () => Promise<T>): Promise<T> => {
  try {
    return await request()
  } catch (error) {
    if (error instanceof HTTPError && error.response.status === 400) {
      // ky has already read the body into `error.data`.
      const refusal = toppingRefusalSchema.safeParse(error.data)
      if (refusal.success) throw new ToppingRefusedError(refusal.data.violations)
    }
    throw error
  }
}

/** Tops the event; answers with what is left of the month. */
export const topEvent = (eventId: string) =>
  withRefusals(async () =>
    toppingAllowanceSchema.parse(
      await api.post(`events/${encodeURIComponent(eventId)}/topping`).json(),
    ),
  )

/** #299: starts paying for one more topping; answers with the gateway's page. */
export const startToppingCheckout = (eventId: string) =>
  withRefusals(async () =>
    toppingCheckoutSchema.parse(
      await api.post(`events/${encodeURIComponent(eventId)}/topping/checkout`).json(),
    ),
  )

/** #299: hands over the result the gateway sent the user back with. */
export const completeToppingCheckout = async (result: string) =>
  toppingCheckoutCompletionSchema.parse(
    await api.post("event-toppings/checkout/complete", { json: { result } }).json(),
  )

/**
 * A query rather than a mutation, as on the page of premium: the detail runs
 * it as it opens, and a query keeps reporting through StrictMode's second
 * mount. Deciding the same result twice changes nothing.
 */
export const toppingCheckoutCompletionQueryOptions = (result: string) =>
  queryOptions({
    queryKey: eventToppingKeys.checkoutCompletion(result),
    queryFn: () => completeToppingCheckout(result),
    enabled: result !== "",
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  })

/** Signed-in pages only: a visitor has no toppings and the request is refused. */
export const myToppingsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: eventToppingKeys.mine(userId),
    queryFn: getMyToppings,
  })
