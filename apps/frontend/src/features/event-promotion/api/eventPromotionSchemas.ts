import { z } from "zod"

/** Why the event cannot be promoted now (#300); the server decides. */
export const promotionViolationSchema = z.enum([
  "ALREADY_PROMOTED",
  "EVENT_NOT_PUBLISHED",
  "EVENT_HIDDEN",
  "EVENT_NOT_PUBLIC",
  "EVENT_STARTED",
  "EVENT_FULL",
  "LIMIT_REACHED",
  "NO_RECIPIENTS",
])

/** #334: why one more promotion cannot be bought now; the server decides. */
export const paidPromotionViolationSchema = z.enum([
  "ALREADY_PROMOTED",
  "EVENT_NOT_PUBLISHED",
  "EVENT_HIDDEN",
  "EVENT_NOT_PUBLIC",
  "EVENT_STARTED",
  "EVENT_FULL",
  /** One premium includes is left: that one is used, none is sold. */
  "INCLUDED_PROMOTION_LEFT",
  "PAID_LIMIT_REACHED",
  "NO_RECIPIENTS",
  /** It would reach fewer than 5 people: not worth paying for. */
  "TOO_FEW_RECIPIENTS",
])

/** How many people, as the organizer may know it: never a number below 5. */
const promotionRecipientsSchema = z.discriminatedUnion("size", [
  z.object({ size: z.literal("NONE") }),
  /** Fewer than 5: the exact number would say too much about them. */
  z.object({ size: z.literal("FEW") }),
  z.object({ size: z.literal("COUNTED"), count: z.number().int() }),
])

/** The organizer's own view of promoting an event; numbers, never people. */
export const eventPromotionStateSchema = z.object({
  promotedAt: z.coerce.date().nullable(),
  /** Whom it reached; before the promotion, whom it would reach now. */
  recipients: promotionRecipientsSchema,
  /** Empty when the event can be promoted now. */
  violations: z.array(promotionViolationSchema),
  limit: z.number().int(),
  remaining: z.number().int(),
  /** The end of the paid month; the next one renews the limit. */
  periodEndsAt: z.coerce.date(),
  /** #334: one more promotion for a price, once the month's are used. */
  paid: z.object({
    price: z.object({ amount: z.number().int(), currency: z.string() }),
    limit: z.number().int(),
    remaining: z.number().int(),
    /** Empty when one can be bought now. */
    violations: z.array(paidPromotionViolationSchema),
  }),
})

/** The user's own promotions of the paid month (#300). */
export const promotionUsageSchema = z.object({
  limit: z.number().int(),
  remaining: z.number().int(),
  /** #334: promotions over the limit left to buy this month. */
  paidRemaining: z.number().int(),
  periodEndsAt: z.coerce.date(),
  /** The newest first. */
  promotions: z.array(
    z.object({
      eventId: z.string(),
      eventTitle: z.string(),
      promotedAt: z.coerce.date(),
      recipients: promotionRecipientsSchema,
      /** #334: paid for over the monthly limit. */
      isPaid: z.boolean(),
    }),
  ),
})

/** #334: the gateway's page to send the user to. */
export const promotionCheckoutSchema = z.object({ redirectUrl: z.string() })

/** #334: how paying for a promotion ended, on the event paid for. */
export const promotionCheckoutCompletionSchema = z.object({
  /** REFUNDED: paid, but the event could no longer be promoted. */
  outcome: z.enum(["SUCCEEDED", "FAILED", "CANCELLED", "REFUNDED"]),
  eventId: z.string().nullable(),
  /** Whom it reached; null unless it was promoted. */
  recipients: promotionRecipientsSchema.nullable(),
})

export type PromotionUsage = z.infer<typeof promotionUsageSchema>
export type PromotionViolation = z.infer<typeof promotionViolationSchema>
export type EventPromotionState = z.infer<typeof eventPromotionStateSchema>
export type PaidPromotionViolation = z.infer<typeof paidPromotionViolationSchema>
export type PromotionCheckoutCompletion = z.infer<typeof promotionCheckoutCompletionSchema>
