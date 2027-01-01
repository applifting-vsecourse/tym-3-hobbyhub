import type { TFunction } from "i18next"

import type { EventPinState } from "@/components/hobbyhub/map/EventPin"
import { freeCount, seatsPhaseOf } from "@/components/hobbyhub/seats/capacity"

import type { EventListItem } from "@/features/event/api/eventSchemas"

type EventPinView = {
  state: Exclude<EventPinState, "selected">
  /** On the pin, short: "3 volná", "Plno"; none on an event that has started. */
  label?: string
  /** For the pin's accessible name, in full: "3 volná místa". */
  seats: string
}

/** What a pin on the map says about the seats of an event. */
export function eventPinOf(
  t: TFunction,
  event: Pick<EventListItem, "takenCount" | "maxParticipants" | "startAt" | "endAt">,
  now: Date,
  locale: string,
): EventPinView {
  if (seatsPhaseOf(event, now) !== "upcoming") {
    return { state: "closed", seats: t("hobbyhub.capacity.running").toLocaleLowerCase(locale) }
  }
  const free = freeCount({ taken: event.takenCount, max: event.maxParticipants })
  if (free === 0) {
    const full = t("hobbyhub.capacity.freeNone")
    return { state: "closed", label: full, seats: full.toLocaleLowerCase(locale) }
  }
  return {
    state: "open",
    label: t("events.map.free", { count: free }),
    seats: t("hobbyhub.capacity.free", { count: free }),
  }
}
