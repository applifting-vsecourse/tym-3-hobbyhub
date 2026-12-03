import { z } from "zod"

// #298, ADR-0034: topping an event. Features do not share schemas, so this
// holds only what the promotion views show of an event; zod drops the rest.

export const PROMOTION_VIOLATIONS = [
  "NOT_PREMIUM",
  "NO_PROMOTION_LEFT",
  "ALREADY_PROMOTED",
  "EVENT_NOT_PROMOTABLE",
] as const

export type PromotionViolation = (typeof PROMOTION_VIOLATIONS)[number]

/** The promotions of the user's paid premium month. */
export const promotionAllowanceSchema = z.object({
  limit: z.number(),
  used: z.number(),
  remaining: z.number(),
  /** When the month ends and the count starts again. */
  renewsAt: z.coerce.date(),
})

export type PromotionAllowance = z.infer<typeof promotionAllowanceSchema>

export const promotedEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  startAt: z.coerce.date(),
})

export type PromotedEvent = z.infer<typeof promotedEventSchema>

export const promotionOverviewSchema = z.object({
  /** Null without premium. */
  allowance: promotionAllowanceSchema.nullable(),
  /** The events the user tops now, soonest first. */
  events: z.array(promotedEventSchema),
})

export type PromotionOverview = z.infer<typeof promotionOverviewSchema>

export const promotionRefusalSchema = z.object({
  violations: z.array(z.enum(PROMOTION_VIOLATIONS)).min(1),
})
