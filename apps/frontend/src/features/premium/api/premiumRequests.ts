import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import {
  checkoutSchema,
  completeCheckoutSchema,
  mockCheckoutSchema,
  mockRedirectSchema,
  paymentsSchema,
  subscriptionSchema,
  type PremiumIntro,
} from "@/features/premium/api/premiumSchemas"

// ADR-0032: always the session's user; nothing here names anyone.

export const getSubscription = async () =>
  subscriptionSchema.parse(await api.get("subscription").json())

export const getPayments = async () =>
  paymentsSchema.parse(await api.get("subscription/payments").json())

/** ADR-0041: closes the offer of premium for a week, on every device. */
export const dismissPremiumTeaser = async () =>
  subscriptionSchema.parse(await api.post("subscription/teaser/dismiss").json())

/** ADR-0057: closes the introduction of a feature for good, on every device. */
export const markIntroSeen = async (intro: PremiumIntro) =>
  subscriptionSchema.parse(await api.post("subscription/intros/seen", { json: { intro } }).json())

/** Where to send the user: the payment gateway's page. */
export const startCheckout = async () =>
  checkoutSchema.parse(await api.post("subscription/checkout").json())

/** Decides the payment from the signed result the gateway sent back. */
export const completeCheckout = async (result: string) =>
  completeCheckoutSchema.parse(
    await api.post("subscription/checkout/complete", { json: { result } }).json(),
  )

/** Where to send the user to verify a new card (1 Kč, refunded at once). */
export const startCardChange = async () =>
  checkoutSchema.parse(await api.post("subscription/card").json())

export const cancelSubscription = async () =>
  subscriptionSchema.parse(await api.post("subscription/cancel").json())

export const resumeSubscription = async () =>
  subscriptionSchema.parse(await api.post("subscription/resume").json())

export const subscriptionQueryOptions = () =>
  queryOptions({
    queryKey: premiumKeys.subscription(),
    queryFn: getSubscription,
  })

/**
 * Hands the gateway's result over. A query rather than a mutation: the page
 * runs it as it opens, and a query keeps reporting to the page through
 * StrictMode's second mount, where a mutation started in an effect stops.
 * Deciding the same result twice changes nothing, so it is safe to repeat.
 */
export const checkoutCompletionQueryOptions = (result: string) =>
  queryOptions({
    queryKey: premiumKeys.checkoutCompletion(result),
    queryFn: () => completeCheckout(result),
    enabled: result !== "",
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  })

export const paymentsQueryOptions = () =>
  queryOptions({
    queryKey: premiumKeys.payments(),
    queryFn: getPayments,
  })

// --- The mock gateway's page ---

export const getMockCheckout = async (session: string) =>
  mockCheckoutSchema.parse(
    await api.get("mock-gateway/checkout", { searchParams: { session } }).json(),
  )

export const payMockCheckout = async (session: string, cardNumber: string) =>
  mockRedirectSchema.parse(
    await api.post("mock-gateway/checkout/pay", { json: { session, cardNumber } }).json(),
  )

export const cancelMockCheckout = async (session: string) =>
  mockRedirectSchema.parse(
    await api.post("mock-gateway/checkout/cancel", { json: { session } }).json(),
  )

export const mockCheckoutQueryOptions = (session: string) =>
  queryOptions({
    queryKey: premiumKeys.mockCheckout(session),
    queryFn: () => getMockCheckout(session),
    // A checkout does not change; refetching only finds it expired.
    staleTime: Infinity,
    retry: false,
  })
