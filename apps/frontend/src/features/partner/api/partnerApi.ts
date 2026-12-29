import { queryOptions } from "@tanstack/react-query"

import { api, HTTPError } from "@/lib/api-client"
import type { Gender } from "@/lib/gender"

import {
  partnerDeckSchema,
  partnerSettingsSchema,
  partnerSwipeSchema,
  type PartnerSettings,
  type PartnerSwipe,
  type PartnerSwipeDirection,
} from "@/features/partner/api/partnerSchemas"

export const partnerKeys = {
  all: () => ["partners"] as const,
  settings: () => [...partnerKeys.all(), "settings"] as const,
  deck: (gender: Gender | undefined) => [...partnerKeys.all(), "deck", gender ?? "all"] as const,
}

/** My own switches of Najdi parťáka. */
export const partnerSettingsQueryOptions = () =>
  queryOptions({
    queryKey: partnerKeys.settings(),
    queryFn: async () => partnerSettingsSchema.parse(await api.get("partners/settings").json()),
  })

/**
 * The next cards of my deck, with what is left of today. The gender
 * filter goes only to someone who shows their own; the server refuses it otherwise.
 */
export const partnerDeckQueryOptions = (gender: Gender | undefined, isEnabled = true) =>
  queryOptions({
    queryKey: partnerKeys.deck(gender),
    queryFn: async () =>
      partnerDeckSchema.parse(
        await api.get("partners/deck", { searchParams: gender ? { gender } : {} }).json(),
      ),
    enabled: isEnabled,
  })

export async function updatePartnerSettings(
  settings: Pick<PartnerSettings, "isEnabled" | "showsGender">,
): Promise<PartnerSettings> {
  return partnerSettingsSchema.parse(await api.put("partners/settings", { json: settings }).json())
}

export async function swipePartner(
  userId: string,
  direction: PartnerSwipeDirection,
): Promise<PartnerSwipe> {
  return partnerSwipeSchema.parse(
    await api.post(`partners/${encodeURIComponent(userId)}/swipe`, { json: { direction } }).json(),
  )
}

/**
 * The deck changed under the swipe: the person left it (blocked, switched
 * off) or the last like of today went in another window. Not a failure to
 * show: the caller reloads the deck.
 */
export const isStaleSwipe = (error: unknown) =>
  error instanceof HTTPError && [400, 404, 409].includes(error.response.status)
