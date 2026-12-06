import { z } from "zod"

// #298, ADR-0037: topping an event. Features do not share schemas, so this
// holds only what the topping views show of an event; zod drops the rest.

export const TOPPING_VIOLATIONS = [
  "NOT_PREMIUM",
  "NO_TOPPING_LEFT",
  "ALREADY_TOPPED",
  "EVENT_NOT_TOPPABLE",
] as const

export type ToppingViolation = (typeof TOPPING_VIOLATIONS)[number]

/** The toppings of the user's paid premium month. */
export const toppingAllowanceSchema = z.object({
  limit: z.number(),
  used: z.number(),
  remaining: z.number(),
  /** When the paid month ends and the count starts again. */
  renewsAt: z.coerce.date(),
})

export type ToppingAllowance = z.infer<typeof toppingAllowanceSchema>

export const toppedEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  startAt: z.coerce.date(),
})

export type ToppedEvent = z.infer<typeof toppedEventSchema>

export const toppingOverviewSchema = z.object({
  /** Null without premium. */
  allowance: toppingAllowanceSchema.nullable(),
  /** The events the user tops now, soonest first. */
  events: z.array(toppedEventSchema),
})

export type ToppingOverview = z.infer<typeof toppingOverviewSchema>

export const toppingRefusalSchema = z.object({
  violations: z.array(z.enum(TOPPING_VIOLATIONS)).min(1),
})
