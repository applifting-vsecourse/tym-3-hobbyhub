import { z } from "zod"

// #298, ADR-0036: topping an event. Features do not share schemas, so this
// holds only what the topping views show of an event; zod drops the rest.

export const TOPPING_VIOLATIONS = [
  "NOT_PREMIUM",
  "NO_TOPPING_LEFT",
  "ALREADY_TOPPED",
  "EVENT_NOT_TOPPABLE",
  // #299: a topping of the month is left, so none is sold.
  "INCLUDED_TOPPING_LEFT",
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
  /** #299: paid for over the monthly limit, not one the month included. */
  isPaidTopping: z.boolean(),
})

export type ToppedEvent = z.infer<typeof toppedEventSchema>

export const toppingOverviewSchema = z.object({
  /** Null without premium. */
  allowance: toppingAllowanceSchema.nullable(),
  /** The events the user tops now, soonest first. */
  events: z.array(toppedEventSchema),
  /** #299, ADR-0037: what one more topping costs once the month's are spent, in haléře. */
  price: z.object({ amount: z.number().int(), currency: z.string() }),
})

export type ToppingOverview = z.infer<typeof toppingOverviewSchema>

export const toppingRefusalSchema = z.object({
  violations: z.array(z.enum(TOPPING_VIOLATIONS)).min(1),
})

/** #299, ADR-0037: the gateway's page to pay for one more topping on. */
export const toppingCheckoutSchema = z.object({ redirectUrl: z.string() })

/**
 * How paying for a topping ended. SUCCEEDED: paid and topped. REFUNDED: paid,
 * but the event could no longer be topped, so the money is returned.
 */
export const toppingCheckoutCompletionSchema = z.object({
  outcome: z.enum(["SUCCEEDED", "FAILED", "CANCELLED", "REFUNDED"]),
  eventId: z.string().nullable(),
})

export type ToppingCheckoutCompletion = z.infer<typeof toppingCheckoutCompletionSchema>
