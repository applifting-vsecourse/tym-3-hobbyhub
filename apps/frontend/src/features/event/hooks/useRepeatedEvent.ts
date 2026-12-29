import { useQuery } from "@tanstack/react-query"

import type { Event } from "@/features/event/api/eventSchemas"
import { manageEventQueryOptions } from "@/features/event/api/manageEventQueryOptions"

/** Whether the person has premium, as far as the page knows. */
type PremiumState = {
  /** Undefined until it is known. */
  isPremium: boolean | undefined
  /** It could not be found out: it stays unknown until `retry`. */
  isError: boolean
  retry: () => void
}

type RepeatedEventQuery = {
  /** The past event to fill the form in after; undefined for a plain new event. */
  event: Event | undefined
  isPending: boolean
  isError: boolean
  /** Asks again for whatever failed. */
  retry: () => void
}

/**
 * The past event a new one repeats, for the form of a new event. Repeating is
 * a premium feature: without it the form opens empty, and while it is not
 * known yet it waits. The event is not asked for before that, so a failure to
 * find out about premium has to be told apart here, or the wait never ends.
 */
export function useRepeatedEvent(
  eventId: string | undefined,
  premium: PremiumState,
): RepeatedEventQuery {
  const query = useQuery({
    ...manageEventQueryOptions(eventId ?? ""),
    enabled: eventId !== undefined && premium.isPremium === true,
  })
  const isRepeating = eventId !== undefined && premium.isPremium !== false
  const isPremiumUnknown = isRepeating && premium.isPremium === undefined && premium.isError
  const isError = isPremiumUnknown || (isRepeating && query.isError && query.data === undefined)
  return {
    event: isRepeating ? query.data : undefined,
    isPending: isRepeating && !isError && query.isPending,
    isError,
    retry: isPremiumUnknown ? premium.retry : () => void query.refetch(),
  }
}
