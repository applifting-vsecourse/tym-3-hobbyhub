import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { eventPromotionKeys } from "@/features/event-promotion/api/eventPromotionKeys"
import {
  eventPromotionStateSchema,
  promotionCheckoutCompletionSchema,
  promotionCheckoutSchema,
  promotionUsageSchema,
} from "@/features/event-promotion/api/eventPromotionSchemas"

/** #300: for the main organizer with premium only; refused to anyone else. */
export const eventPromotionQueryOptions = (eventId: string, userId: string) =>
  queryOptions({
    queryKey: eventPromotionKeys.state(eventId, userId),
    queryFn: async () =>
      eventPromotionStateSchema.parse(await api.get(`events/${eventId}/promotion`).json()),
  })

/** What the user used of their promotions in the paid month; refused without premium. */
export const promotionUsageQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: eventPromotionKeys.usage(userId),
    queryFn: async () => promotionUsageSchema.parse(await api.get("event-promotions/mine").json()),
  })

/** Invites the people the server picks; works once per event. */
export const promoteEvent = async (eventId: string) =>
  eventPromotionStateSchema.parse(await api.post(`events/${eventId}/promotion`).json())

/** #334: starts paying for one more promotion; answers with the gateway's page. */
export const startPromotionCheckout = async (eventId: string) =>
  promotionCheckoutSchema.parse(
    await api.post(`events/${encodeURIComponent(eventId)}/promotion/checkout`).json(),
  )

/** #334: hands over the result the gateway sent the user back with. */
export const completePromotionCheckout = async (result: string) =>
  promotionCheckoutCompletionSchema.parse(
    await api.post("event-promotions/checkout/complete", { json: { result } }).json(),
  )

/**
 * A query rather than a mutation, as for a topping (#299): the detail runs it
 * as it opens, and a query keeps reporting through StrictMode's second mount.
 * Deciding the same result twice changes nothing.
 */
export const promotionCheckoutCompletionQueryOptions = (result: string) =>
  queryOptions({
    queryKey: eventPromotionKeys.checkoutCompletion(result),
    queryFn: () => completePromotionCheckout(result),
    enabled: result !== "",
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  })
