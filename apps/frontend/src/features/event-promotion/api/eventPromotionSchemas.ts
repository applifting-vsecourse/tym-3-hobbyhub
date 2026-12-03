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

/** The organizer's own view of promoting an event; numbers, never people. */
export const eventPromotionStateSchema = z.object({
  promotedAt: z.coerce.date().nullable(),
  /** Whom it reached; before the promotion, whom it would reach now. */
  recipients: z.discriminatedUnion("size", [
    z.object({ size: z.literal("NONE") }),
    /** Fewer than 5: the exact number would say too much about them. */
    z.object({ size: z.literal("FEW") }),
    z.object({ size: z.literal("COUNTED"), count: z.number().int() }),
  ]),
  /** Empty when the event can be promoted now. */
  violations: z.array(promotionViolationSchema),
  limit: z.number().int(),
  remaining: z.number().int(),
  /** The end of the paid month; the next one renews the limit. */
  periodEndsAt: z.coerce.date(),
})

export type PromotionViolation = z.infer<typeof promotionViolationSchema>
export type EventPromotionState = z.infer<typeof eventPromotionStateSchema>
