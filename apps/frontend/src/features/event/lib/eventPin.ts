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
  const phase = seatsPhaseOf(event, now)
  if (phase !== "upcoming") {
    // A map left open may still hold an event that has ended meanwhile.
    const words = t(phase === "over" ? "events.detail.state.finished" : "hobbyhub.capacity.running")
    return { state: "closed", seats: words.toLocaleLowerCase(locale) }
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
