import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { flushSync } from "react-dom"

import { useLastReturn } from "@/hooks/useLastReturn"
import { goTo } from "@/lib/redirect"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import {
  cancelSubscription,
  dismissPremiumTeaser,
  markIntroSeen,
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
 * Whether the signed-in user surely has no premium. Premium may be bought in
 * another window or on another device, so an answer counts only when it was
 * loaded since this page opened. "checking" is the time after the user came back
 * to the tab, until the answer is confirmed: it was "sure" when they left. Any
 * other refetch in the background changes nothing.
 */
export function useNoPremium({ isEnabled = true }: { isEnabled?: boolean } = {}):
  "sure" | "checking" | "unknown" {
  const query = useQuery({ ...subscriptionQueryOptions(), enabled: isEnabled })
  const lastReturn = useLastReturn()

  if (!query.isSuccess || !query.isFetchedAfterMount || query.data.isPremium) return "unknown"
  return lastReturn !== null && query.dataUpdatedAt >= lastReturn ? "sure" : "checking"
}

/**
 * For a page that waits until it knows: says also when asking failed, so the
 * page can offer another try instead of waiting for good.
 */
export function usePremiumState() {
  const query = useQuery(subscriptionQueryOptions())
  return {
    isPremium: query.data?.isPremium,
    isError: query.isError && query.data === undefined,
    retry: () => void query.refetch(),
  }
}

/** ADR-0041: closes the offer of premium for a week, on every device. */
export function useDismissPremiumTeaser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: dismissPremiumTeaser,
    onSuccess: (subscription) => queryClient.setQueryData(premiumKeys.subscription(), subscription),
  })
}

/** ADR-0057: closes the introduction of a feature for good, on every device. */
export function useMarkIntroSeen() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markIntroSeen,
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

/**
 * Starts a payment and leaves for the gateway's page. `onLeave` runs right
 * before that, and not at all when the payment cannot start.
 */
export function useStartCheckout({ onLeave }: { onLeave?: () => void } = {}) {
  return useMutation({
    mutationFn: startCheckout,
    onSuccess: ({ redirectUrl }) => {
      // Rendered before going: the browser asks about unsaved changes by what
      // the form's guard registered in its last render.
      if (onLeave) flushSync(onLeave)
      goTo(redirectUrl)
    },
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
