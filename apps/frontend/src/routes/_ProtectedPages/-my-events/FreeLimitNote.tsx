import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PremiumReminder } from "@/components/hobbyhub/premium/reminders/PremiumReminder"

import { freeLimitsQueryOptions } from "@/features/event/api/myEventsQueryOptions"
import { useIsPremium } from "@/features/premium/hooks/usePremium"

type FreeLimitNoteProps = {
  readonly userId: string
  /** The events the member hosts, or the ones they watch for a free seat. */
  readonly of: "events" | "watching"
}

/**
 * Reminds a member of a limit they never meet: how many they have and how many
 * it would be without premium. Silent for whoever would fit under it anyway.
 */
export function FreeLimitNote({ userId, of }: FreeLimitNoteProps) {
  const { t } = useTranslation()
  const isPremium = useIsPremium()
  const limits = useQuery({ ...freeLimitsQueryOptions(userId), enabled: isPremium }).data

  if (!isPremium || !limits) return null
  const { count, freeLimit } = limits[of]
  if (count <= freeLimit) return null
  return <PremiumReminder>{t(`myEvents.freeLimits.${of}`, { count, freeLimit })}</PremiumReminder>
}
