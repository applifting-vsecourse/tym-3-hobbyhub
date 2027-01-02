import type { Status } from "@/components/hobbyhub/StatusBadge"

import type { ApplicationStatus, PastEvent } from "@/features/event/api/myEventsSchemas"

type PastBadge = { key: "HOSTED" | ApplicationStatus; status: Status }

const STATUSES: Record<ApplicationStatus, Status> = {
  APPROVED: "approved",
  // The event came and went without an answer.
  PENDING: "neutral",
  SUBSTITUTE: "neutral",
  REJECTED: "rejected",
  WITHDRAWN: "neutral",
  EVENT_CANCELLED: "rejected",
}

const CALLED_OFF: PastBadge = { key: "EVENT_CANCELLED", status: STATUSES.EVENT_CANCELLED }

/** How a past event ended for the person: as its host, or with their application. */
export function pastBadgesOf({ isHost, status, isEventCancelled }: PastEvent): PastBadge[] {
  if (isHost) {
    return [{ key: "HOSTED", status: "hosting" }, ...(isEventCancelled ? [CALLED_OFF] : [])]
  }
  return status ? [{ key: status, status: STATUSES[status] }] : []
}
