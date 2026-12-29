import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { goTo } from "@/lib/redirect"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import {
  cancelSubscription,
  dismissPremiumTeaser,
  resumeSubscription,
  startCardChange,
  startCheckout,
  subscriptionQueryOptions,
} from "@/features/premium/api/premiumRequests"
import type { Subscription } from "@/features/premium/api/premiumSchemas"

/**
 * ADR-0032: "has the signed-in user paid for premium?", the frontend's
 * one way to ask. False until it is known. Signed-in pages only: for a visitor
 * the request is refused, so a page open to visitors asks only once it knows
 * who is there (`isEnabled`).
 */
export function useIsPremium({ isEnabled = true }: { isEnabled?: boolean } = {}) {
  const query = useQuery({ ...subscriptionQueryOptions(), enabled: isEnabled })
  return query.data?.isPremium ?? false
}

/**
 * The signed-in user's premium where the page must tell "no premium"
 * from "not known yet", e.g. to offer premium only to someone who surely has
 * none. `subscription` is undefined until it is known.
 */
export function useSubscription({ isEnabled = true }: { isEnabled?: boolean } = {}) {
  return useQuery({ ...subscriptionQueryOptions(), enabled: isEnabled }).data
}

/**
 * True only when the signed-in user surely has no premium. An older answer does
 * not count once a newer request failed: premium may have been bought since.
 */
export function useSurelyHasNoPremium({ isEnabled = true }: { isEnabled?: boolean } = {}) {
  const query = useQuery({ ...subscriptionQueryOptions(), enabled: isEnabled })
  return query.isSuccess && !query.data.isPremium
}

/** ADR-0041: closes the offer of premium for a week, on every device. */
export function useDismissPremiumTeaser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: dismissPremiumTeaser,
    onSuccess: (subscription) => queryClient.setQueryData(premiumKeys.subscription(), subscription),
  })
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
