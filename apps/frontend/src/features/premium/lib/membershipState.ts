import type { Subscription } from "@/features/premium/api/premiumSchemas"

/** What becomes of a running premium: it renews, or why it will not. */
export type MembershipState = "active" | "cancelled" | "renewalFailed"

/** Null without premium, whether it ended or never was. */
export const membershipOf = (subscription: Subscription): MembershipState | null => {
  if (!subscription.isPremium) return null
  // Premium still runs, but nothing renews it: the renewal failed.
  if (subscription.status === "EXPIRED") return "renewalFailed"
  return subscription.cancelAtPeriodEnd ? "cancelled" : "active"
}
