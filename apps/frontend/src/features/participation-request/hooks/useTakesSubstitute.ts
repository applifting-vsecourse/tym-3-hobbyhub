import { useInfiniteQuery } from "@tanstack/react-query"

import { participantsQueryOptions } from "@/features/participation-request/api/participantsQueryOptions"
import { isFull, type ManagedEvent } from "@/features/participation-request/lib/requestDecision"

/**
 * ADR-0051: whether approving on a full event makes one more substitute. With
 * a limit, the organizer's own list says how many wait; until it is known the
 * approval is offered, and the server is the one that counts.
 */
export function useTakesSubstitute(event: ManagedEvent): boolean {
  const { maxSubstitutes } = event
  const isCounted = isFull(event) && event.allowsSubstitutes && maxSubstitutes !== null
  const { data } = useInfiniteQuery({
    ...participantsQueryOptions(event.id, "WAITLISTED"),
    enabled: isCounted,
  })
  if (!isCounted) return event.allowsSubstitutes
  const waiting = data?.pages[0]?.total
  return waiting === undefined || waiting < maxSubstitutes
}
