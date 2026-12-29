import { z } from "zod"

/** Why saving the event is refused now. Removing never is. */
export const interestRuleViolationSchema = z.enum([
  "EVENT_CANCELLED",
  "EVENT_NOT_HELD",
  "EVENT_FINISHED",
  "EVENT_STARTED",
  "IS_ORGANIZER",
  "EVENT_PRIVATE",
])

/**
 * Why watching the event for a free seat is refused now. EVENT_NOT_FULL:
 * there is a seat to take. The rest: the person could not ask to join anyway.
 * Stopping never is.
 */
export const watchRuleViolationSchema = z.enum([
  "EVENT_NOT_FULL",
  "EVENT_CANCELLED",
  "EVENT_NOT_HELD",
  "EVENT_FINISHED",
  "EVENT_STARTED",
  "IS_ORGANIZER",
  "HAS_SEAT",
  // ADR-0051: a substitute gets the next free seat without asking.
  "IS_SUBSTITUTE",
  "ALREADY_REQUESTED",
  "REJECTED_BEFORE",
  "BLOCKED_ORGANIZER",
  "EVENT_PRIVATE",
])

export type WatchRuleViolation = z.infer<typeof watchRuleViolationSchema>

/** The signed-in person's own state on an event; nothing about anyone else. */
export const eventInterestStateSchema = z.object({
  isSaved: z.boolean(),
  /** Empty when the event may be saved now. */
  violations: z.array(interestRuleViolationSchema),
  /** They watch the event for a free seat; only ever a saved one. */
  isWatching: z.boolean(),
  /** Empty when they may start watching now. */
  watchViolations: z.array(watchRuleViolationSchema),
  /**
   * A seat freed up and the person, with premium, knows before the others:
   * when those hear. Null without a head start.
   */
  headStartUntil: z.coerce.date().nullable().default(null),
})

export type EventInterestState = z.infer<typeof eventInterestStateSchema>
