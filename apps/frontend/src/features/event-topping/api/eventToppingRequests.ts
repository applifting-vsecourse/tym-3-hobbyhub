import { queryOptions } from "@tanstack/react-query"

import { api, HTTPError } from "@/lib/api-client"

import { eventToppingKeys } from "@/features/event-topping/api/eventToppingKeys"
import {
  toppingAllowanceSchema,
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

/** Tops the event; answers with what is left of the month. */
export const topEvent = async (eventId: string) => {
  try {
    return toppingAllowanceSchema.parse(
      await api.post(`events/${encodeURIComponent(eventId)}/topping`).json(),
    )
  } catch (error) {
    if (error instanceof HTTPError && error.response.status === 400) {
      // ky has already read the body into `error.data`.
      const refusal = toppingRefusalSchema.safeParse(error.data)
      if (refusal.success) throw new ToppingRefusedError(refusal.data.violations)
    }
    throw error
  }
}

/** Signed-in pages only: a visitor has no toppings and the request is refused. */
export const myToppingsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: eventToppingKeys.mine(userId),
    queryFn: getMyToppings,
  })
