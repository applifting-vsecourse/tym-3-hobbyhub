import { seatsPhaseOf } from "@/components/hobbyhub/seats/capacity"

import type { EventListItem } from "@/features/event/api/eventSchemas"

/** The seats of an event the way its row or card takes them. */
export const eventSeatsOf = (event: EventListItem, now: Date, isCalledOff = false) => ({
  taken: event.takenCount,
  min: event.minParticipants,
  max: event.maxParticipants,
  phase: seatsPhaseOf(event, now, isCalledOff),
})
