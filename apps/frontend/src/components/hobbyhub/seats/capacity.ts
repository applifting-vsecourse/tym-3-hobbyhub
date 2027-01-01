import type { TFunction } from "i18next"

import type { SeatState } from "@/components/hobbyhub/seats/Seat"

export type Capacity = {
  taken: number
  /** People needed for the event to happen. "Missing" always counts towards this. */
  min: number
  /** Optional cap above the minimum; defaults to the minimum. */
  max?: number
}

/** How many seats are still missing to reach the minimum. */
export function missingCount({ taken, min }: Capacity) {
  return Math.max(min - taken, 0)
}

/** Seat states in display order: taken, then missing up to the minimum, then free. */
export function seatStates(capacity: Capacity): SeatState[] {
  const max = Math.max(capacity.max ?? capacity.min, capacity.min)
  const taken = Math.min(Math.max(capacity.taken, 0), max)
  const missing = missingCount({ ...capacity, taken })
  const free = max - taken - missing

  return [
    ...new Array<SeatState>(taken).fill("taken"),
    ...new Array<SeatState>(missing).fill("missing"),
    ...new Array<SeatState>(free).fill("free"),
  ]
}

/**
 * Where an event stands for someone who would like a seat: `upcoming` takes
 * people, `running` has started and takes nobody, `over` has ended or was
 * called off.
 */
export type SeatsPhase = "upcoming" | "running" | "over"

/** The phase by the clock; a list that knows the event was called off says so. */
export function seatsPhaseOf(
  { startAt, endAt }: { startAt: Date; endAt: Date },
  now: Date,
  isCalledOff = false,
): SeatsPhase {
  if (isCalledOff || endAt <= now) return "over"
  return startAt <= now ? "running" : "upcoming"
}

/**
 * One-line summary used as the accessible name of seat graphics. How many
 * seats are free only matters while one can still be taken.
 */
export function capacityLabel(t: TFunction, capacity: Capacity, phase: SeatsPhase = "upcoming") {
  const total = capacity.max ?? capacity.min
  const values = { taken: capacity.taken, total }
  if (phase !== "upcoming") return t("hobbyhub.capacity.summary", values)
  const free = freeCount({ taken: capacity.taken, max: total })
  return free > 0
    ? t("hobbyhub.capacity.summaryFree", { ...values, count: free })
    : t("hobbyhub.capacity.summaryFull", values)
}

/** From this many free seats down the words say they are the last ones. */
export const LAST_SEATS = 3

/** A roster with more seats than this is summed up, not drawn seat by seat. */
export const ROSTER_SUMMARY_ABOVE = 4

/** Seats still free up to the cap, the number an attendee cares about. */
export function freeCount({ taken, max }: { taken: number; max: number }) {
  return Math.max(max - taken, 0)
}
