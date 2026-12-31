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
  // ADR-0038: EVENT_TOPPING is one topping over the monthly limit.
  // ADR-0043: EVENT_PROMOTION is one promotion over the monthly limit.
  type: z.enum(["INITIAL", "RENEWAL", "EVENT_TOPPING", "EVENT_PROMOTION"]),
  status: z.enum(["PENDING", "SUCCEEDED", "FAILED", "CANCELLED"]),
  amount: z.number().int(),
  currency: z.string(),
  periodStart: z.coerce.date().nullable(),
  periodEnd: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
  // The event a topping paid for; null otherwise, or once it is gone.
  event: z.object({ id: z.string(), title: z.string() }).nullable(),
})

export type Payment = z.infer<typeof paymentSchema>

export const paymentsSchema = z.array(paymentSchema)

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
