import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { eventPromotionKeys } from "@/features/event-promotion/api/eventPromotionKeys"
import {
  eventPromotionStateSchema,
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
