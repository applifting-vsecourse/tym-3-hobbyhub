import { z } from "zod"

import { checkoutOutcomeSchema, type CheckoutOutcome } from "@/features/premium/api/premiumSchemas"

/**
 * The premium features a user without premium is offered, and comes
 * back to after paying.
 */
export const PREMIUM_OFFER_FEATURES = [
  "promote",
  "private",
  "boost",
  "partner",
  "cover",
  "repeat",
  "statistics",
  "watch",
  "watchMore",
  "events",
  "groups",
  "composition",
] as const
export type PremiumOfferFeature = (typeof PREMIUM_OFFER_FEATURES)[number]

// The tab's own storage: it survives the trip to the gateway and back in the
// same tab, and nothing of it leaves the browser.
const STORAGE_KEY = "hobbyhub.premiumReturn"

/**
 * A path inside the app: one leading slash, never two (`//host` is another
 * site) and no backslash, which browsers read as a slash. The gateway sends
 * the user back to the page of premium; this is where the app then takes them.
 */
const internalPath = z
  .string()
  .max(2000)
  .refine((path) => path.startsWith("/") && !path.startsWith("//") && !path.includes("\\"))

const premiumReturnSchema = z.object({
  path: internalPath,
  feature: z.enum(PREMIUM_OFFER_FEATURES),
  // What was typed on the page, e.g. a new event, given back as it was.
  draft: z.unknown().optional(),
  // Set once the gateway decided; until then the user is still paying.
  outcome: checkoutOutcomeSchema.optional(),
})

export type PremiumReturn = z.infer<typeof premiumReturnSchema>

const read = (): PremiumReturn | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = premiumReturnSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

const write = (value: PremiumReturn | null) => {
  try {
    if (value) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // A full or blocked storage loses only the way back; the payment goes on.
  }
}

/** Before leaving for the gateway: where to come back to, and with what. */
export const rememberPremiumReturn = (value: Omit<PremiumReturn, "outcome">) => write(value)

/**
 * On the page of premium, once the gateway decided: keeps the outcome for the
 * page the user came from and says where that is and what they wanted there.
 * Null when the payment did not start from an offer (the page of premium
 * itself, a card change).
 */
export const settlePremiumReturn = (
  outcome: CheckoutOutcome | null,
): Pick<PremiumReturn, "path" | "feature"> | null => {
  const value = read()
  if (!value || !outcome) {
    write(null)
    return null
  }
  write({ ...value, outcome })
  return { path: value.path, feature: value.feature }
}

/**
 * On the page the user came back to: the outcome and the draft of `feature`,
 * or null when there is none for this page. It only reads, so it is safe in a
 * render; `clearPremiumReturn` drops it once the page has used it.
 */
export const peekPremiumReturn = (
  path: string,
  feature: PremiumOfferFeature,
): (PremiumReturn & { outcome: CheckoutOutcome }) | null => {
  const value = read()
  if (!value?.outcome || value.path !== path || value.feature !== feature) return null
  return { ...value, outcome: value.outcome }
}

export const clearPremiumReturn = () => write(null)

/** Whether the payment the user came back from got them premium. */
export const hasPaid = (outcome: CheckoutOutcome) =>
  // REFUNDED: premium was paid already, in another tab; either way it is on.
  outcome === "SUCCEEDED" || outcome === "REFUNDED"
