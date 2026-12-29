import { useEffect, useRef } from "react"

import { countEventView } from "@/features/event-statistics/api/eventStatisticsRequests"

type CountedPage = {
  eventId: string
  invite?: string
  /** The detail is on the screen; a page that was not found is no open. */
  isShown: boolean
}

/**
 * Counts one open of the event detail for its statistics. Once for the page,
 * however often it renders or loads its data again; nothing about it is kept
 * in the browser. Quiet when it fails: the page works without it.
 */
export function useCountEventView({ eventId, invite, isShown }: CountedPage) {
  const countedId = useRef<string | null>(null)
  useEffect(() => {
    if (!isShown || countedId.current === eventId) return
    countedId.current = eventId
    countEventView(eventId, invite).catch(() => undefined)
  }, [eventId, invite, isShown])
}
