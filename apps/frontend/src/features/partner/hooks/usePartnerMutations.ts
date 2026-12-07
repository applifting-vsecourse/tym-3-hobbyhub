import { useMutation, useQueryClient } from "@tanstack/react-query"

import { friendshipRootKey } from "@/lib/friend-requests"

import { partnerKeys, swipePartner, updatePartnerSettings } from "@/features/partner/api/partnerApi"
import type {
  PartnerDeck,
  PartnerSettings,
  PartnerSwipeDirection,
} from "@/features/partner/api/partnerSchemas"

/** #302: switching Najdi parťáka and showing my gender; the deck reloads. */
export function useUpdatePartnerSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (settings: Pick<PartnerSettings, "isEnabled" | "showsGender">) =>
      updatePartnerSettings(settings),
    onSuccess: (settings) => {
      queryClient.setQueryData(partnerKeys.settings(), settings)
      return queryClient.invalidateQueries({ queryKey: partnerKeys.all() })
    },
  })
}

/**
 * #302: one swipe. The card leaves the deck at once (the cache), with what is
 * left of today; once the page is used up, the next one loads. A match makes
 * a friend, so the friends reload too.
 */
export function useSwipePartner(deckKey: readonly unknown[]) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ userId, direction }: { userId: string; direction: PartnerSwipeDirection }) =>
      swipePartner(userId, direction),
    onSuccess: async (swipe, { userId }) => {
      const deck = queryClient.setQueryData<PartnerDeck>(
        deckKey,
        (previous) =>
          previous && {
            ...previous,
            allowance: swipe.allowance,
            cards: previous.cards.filter((card) => card.id !== userId),
          },
      )
      if (swipe.result === "MATCHED") {
        await queryClient.invalidateQueries({ queryKey: friendshipRootKey })
      }
      if (!deck || deck.cards.length === 0 || swipe.allowance.likesLeft === 0) {
        await queryClient.invalidateQueries({ queryKey: deckKey })
      }
    },
    // The deck changed meanwhile (blocked, switched off, the last like used in
    // another window): load the real one.
    onError: () => queryClient.invalidateQueries({ queryKey: deckKey }),
  })
}
