import type { Status } from "@/components/hobbyhub/StatusBadge"

import type { ApplicationStatus, InterestedEvent } from "@/features/event/api/myEventsSchemas"

export const BADGES: Record<ApplicationStatus, Status> = {
  PENDING: "pending",
  APPROVED: "approved",
  SUBSTITUTE: "substitute",
  REJECTED: "rejected",
  WITHDRAWN: "neutral",
  EVENT_CANCELLED: "rejected",
}

/**
 * The states of one's own application that a saved event's row shows: the
 * event stays on "Zajímá mě" once the person applies, so the row has to say
 * they did. Someone who signed off may ask again, so they see only the seats.
 */
const SHOWN_APPLICATIONS = ["APPROVED", "SUBSTITUTE", "PENDING", "REJECTED"] as const

export const shownApplicationOf = ({ applicationStatus }: InterestedEvent) =>
  SHOWN_APPLICATIONS.find((status) => status === applicationStatus)

export const isWatchedForSeat = (event: InterestedEvent, now: Date) =>
  event.state === "UPCOMING" && event.startAt > now && event.watchesFreeSpot

/** Whether the row of a saved event has any badge beside its seats. */
export const hasInterestedBadge = (event: InterestedEvent, now: Date) =>
  event.state !== "UPCOMING" ||
  shownApplicationOf(event) !== undefined ||
  isWatchedForSeat(event, now)
