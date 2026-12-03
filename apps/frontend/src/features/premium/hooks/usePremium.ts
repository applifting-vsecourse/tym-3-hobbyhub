import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import {
  cancelSubscription,
  resumeSubscription,
  startCardChange,
  startCheckout,
  subscriptionQueryOptions,
} from "@/features/premium/api/premiumRequests"
import type { Subscription } from "@/features/premium/api/premiumSchemas"
import { goTo } from "@/features/premium/lib/redirect"

/**
 * #297, ADR-0032: "has the signed-in user paid for premium?", the frontend's
 * one way to ask. False until it is known. Signed-in pages only: for a visitor
 * the request is refused, so a page open to visitors asks only once it knows
 * who is there (`isEnabled`).
 */
export function useIsPremium({ isEnabled = true }: { isEnabled?: boolean } = {}) {
  const query = useQuery({ ...subscriptionQueryOptions(), enabled: isEnabled })
  return query.data?.isPremium ?? false
}

function usePremiumMutation<TArgs, TResult>(send: (args: TArgs) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSettled: () => queryClient.invalidateQueries({ queryKey: premiumKeys.all() }),
  })
}

/** Starts a payment and leaves for the gateway's page. */
export function useStartCheckout() {
  return useMutation({
    mutationFn: startCheckout,
    onSuccess: ({ redirectUrl }) => goTo(redirectUrl),
  })
}

/** Leaves for the gateway to verify a new card. */
export function useStartCardChange() {
  return useMutation({
    mutationFn: startCardChange,
    onSuccess: ({ redirectUrl }) => goTo(redirectUrl),
  })
}

export const useCancelSubscription = () =>
  usePremiumMutation<void, Subscription>(cancelSubscription)

export const useResumeSubscription = () =>
  usePremiumMutation<void, Subscription>(resumeSubscription)
