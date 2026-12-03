import { queryOptions } from "@tanstack/react-query"

import { api, HTTPError } from "@/lib/api-client"

import { promotionKeys } from "@/features/promotion/api/promotionKeys"
import {
  promotionAllowanceSchema,
  promotionOverviewSchema,
  promotionRefusalSchema,
  type PromotionViolation,
} from "@/features/promotion/api/promotionSchemas"

/** The server refused to top the event for a reason the sheet can explain. */
export class PromotionRefusedError extends Error {
  constructor(readonly violations: PromotionViolation[]) {
    super(violations.join(", "))
    this.name = "PromotionRefusedError"
  }
}

export const getPromotionOverview = async () =>
  promotionOverviewSchema.parse(await api.get("promotions").json())

/** Tops the event; answers with what is left of the month. */
export const promoteEvent = async (eventId: string) => {
  try {
    return promotionAllowanceSchema.parse(
      await api.post(`events/${encodeURIComponent(eventId)}/promotion`).json(),
    )
  } catch (error) {
    if (error instanceof HTTPError && error.response.status === 400) {
      // ky has already read the body into `error.data`.
      const refusal = promotionRefusalSchema.safeParse(error.data)
      if (refusal.success) throw new PromotionRefusedError(refusal.data.violations)
    }
    throw error
  }
}

/** Signed-in pages only: a visitor has no promotions and the request is refused. */
export const promotionOverviewQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: promotionKeys.overview(userId),
    queryFn: getPromotionOverview,
  })
