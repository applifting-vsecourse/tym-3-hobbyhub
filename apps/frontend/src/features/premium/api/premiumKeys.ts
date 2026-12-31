import type { PaymentFilter } from "@/features/premium/api/premiumSchemas"

export const premiumKeys = {
  all: () => ["premium"] as const,
  subscription: () => [...premiumKeys.all(), "subscription"] as const,
  payments: () => [...premiumKeys.all(), "payments"] as const,
  recentPayments: () => [...premiumKeys.payments(), "recent"] as const,
  paymentHistory: (filter: PaymentFilter) =>
    [...premiumKeys.payments(), "history", filter] as const,
  // Outside `all` on purpose: invalidating premium must not send the
  // gateway's result again.
  checkoutCompletion: (result: string) => ["premium-checkout", result] as const,
  mockCheckout: (session: string) => [...premiumKeys.all(), "mock-checkout", session] as const,
}
