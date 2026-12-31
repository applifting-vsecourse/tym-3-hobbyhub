import { z } from "zod"

// ADR-0032: the signed-in user's own premium; nobody else sees it.

// ADR-0057: the features that introduce themselves to a member once.
export const premiumIntroSchema = z.enum(["COMPOSITION", "STATISTICS"])

export type PremiumIntro = z.infer<typeof premiumIntroSchema>

export const subscriptionSchema = z.object({
  // The single source of truth: the paid period has not ended.
  isPremium: z.boolean(),
  // NONE: never subscribed. ACTIVE: renews unless cancelled. EXPIRED: will
  // not renew; premium may still run to `currentPeriodEnd`.
  status: z.enum(["NONE", "ACTIVE", "EXPIRED"]),
  currentPeriodStart: z.coerce.date().nullable(),
  currentPeriodEnd: z.coerce.date().nullable(),
  cancelAtPeriodEnd: z.boolean(),
  // The card the renewals are charged to; only the owner sees it.
  cardLast4: z.string().nullable(),
  // In haléře.
  price: z.object({ amount: z.number().int(), currency: z.string() }),
  // ADR-0041: the user closed the offer of premium; it stays hidden
  // until then, on every device. Null: it may show.
  teaserHiddenUntil: z.coerce.date().nullable(),
  // The introductions the user has closed.
  seenIntros: z.array(premiumIntroSchema),
})

export type Subscription = z.infer<typeof subscriptionSchema>

export const paymentSchema = z.object({
  id: z.string(),
  // What to say when asking about the payment: "HH-2026-7K3F9Q".
  number: z.string(),
  // ADR-0038: EVENT_TOPPING is one topping over the monthly limit.
  // ADR-0043: EVENT_PROMOTION is one promotion over the monthly limit.
  type: z.enum(["INITIAL", "RENEWAL", "EVENT_TOPPING", "EVENT_PROMOTION"]),
  // REFUND_PENDING: the money is on its way back.
  status: z.enum(["SUCCEEDED", "FAILED", "REFUND_PENDING", "REFUNDED"]),
  amount: z.number().int(),
  currency: z.string(),
  periodStart: z.coerce.date().nullable(),
  periodEnd: z.coerce.date().nullable(),
  // When the gateway decided it; the person left for the gateway a while before.
  decidedAt: z.coerce.date(),
  // The card that paid or was refused; null when nobody wrote it down.
  cardLast4: z.string().nullable(),
  // The event a topping or a promotion paid for; null otherwise, or once it is gone.
  event: z.object({ id: z.string(), title: z.string(), startAt: z.coerce.date() }).nullable(),
})

export type Payment = z.infer<typeof paymentSchema>

export const paymentPageSchema = z.object({
  items: z.array(paymentSchema),
  // All that match the filter.
  total: z.number().int(),
  // The years the user paid in, the latest first, whatever the filter.
  years: z.array(z.number().int()),
})

/** What a payment was for; small, as it stands in the address. */
export const PAYMENT_KINDS = ["subscription", "topping", "promotion"] as const

/** The filter of the history. A nonsense in the address filters nothing. */
export const paymentFilterSchema = z.object({
  kind: z.enum(PAYMENT_KINDS).optional().catch(undefined),
  year: z.number().int().min(2026).max(2100).optional().catch(undefined),
})

export type PaymentFilter = z.infer<typeof paymentFilterSchema>

export const checkoutSchema = z.object({ redirectUrl: z.string() })

// REFUNDED: paid, but premium was paid already (another tab paid first), so
// this payment is returned.
export const checkoutOutcomeSchema = z.enum(["SUCCEEDED", "FAILED", "CANCELLED", "REFUNDED"])

export type CheckoutOutcome = z.infer<typeof checkoutOutcomeSchema>

export const checkoutPurposeSchema = z.enum(["SUBSCRIPTION", "CARD_CHANGE"])

export type CheckoutPurpose = z.infer<typeof checkoutPurposeSchema>

export const completeCheckoutSchema = z.object({
  outcome: checkoutOutcomeSchema,
  // Paying for premium, or verifying a new card.
  purpose: checkoutPurposeSchema,
  subscription: subscriptionSchema,
})

// The mock gateway's own page (not our API in spirit: a real gateway serves
// it from its own domain).
export const mockTestCardSchema = z.object({
  number: z.string(),
  behaviour: z.enum(["SUCCEEDS", "DECLINED", "RENEWALS_FAIL"]),
})

export type MockTestCard = z.infer<typeof mockTestCardSchema>

export const mockCheckoutSchema = z.object({
  amount: z.number().int(),
  currency: z.string(),
  description: z.string(),
  // What is paid for; a card check is refunded right after; a topping,
  // a promotion.
  purpose: z.enum(["PREMIUM", "CARD_VERIFICATION", "EVENT_TOPPING", "EVENT_PROMOTION"]),
  testCards: z.array(mockTestCardSchema),
})

export type MockCheckout = z.infer<typeof mockCheckoutSchema>

export const mockRedirectSchema = z.object({ redirectUrl: z.string() })
