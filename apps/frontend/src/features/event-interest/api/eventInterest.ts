import { z } from "zod"

import { api } from "@/lib/api-client"
import { errorDetailsOf, isRefusedFor, refusalOf } from "@/lib/apiError"

import {
  eventInterestStateSchema,
  watchRuleViolationSchema,
  type EventInterestState,
  type WatchRuleViolation,
} from "@/features/event-interest/api/eventInterestSchemas"

/** Idempotent: saving an event that is already on the list keeps it there once. */
export async function saveEventInterest(eventId: string): Promise<EventInterestState> {
  return eventInterestStateSchema.parse(await api.put(`events/${eventId}/interest`).json())
}

/**
 * Idempotent, and allowed whatever happened to the event since.
 * `shouldKeepAlive` lets the request outlive a closing tab.
 */
export async function removeEventInterest(
  eventId: string,
  { shouldKeepAlive = false }: { shouldKeepAlive?: boolean } = {},
): Promise<void> {
  await api.delete(`events/${eventId}/interest`, { keepalive: shouldKeepAlive })
}

/** The server refused to start watching; `violations` says why. */
export class WatchRefusedError extends Error {
  constructor(readonly violations: WatchRuleViolation[]) {
    super(violations.join(", "))
    this.name = "WatchRefusedError"
  }
}

const watchLimitSchema = z.object({
  watched: z
    .array(z.object({ id: z.string(), title: z.string(), startAt: z.coerce.date() }))
    .min(1),
})
export type WatchedEvent = z.infer<typeof watchLimitSchema>["watched"][number]

/** Without premium only so many events may be watched at once; `watched` are the ones that are. */
export class WatchLimitError extends Error {
  constructor(readonly watched: WatchedEvent[]) {
    super("WATCH_LIMIT_REACHED")
    this.name = "WatchLimitError"
  }
}

/**
 * Watch the full event for a free seat; saves it to the list too. Idempotent.
 * `insteadOf` stops being watched in the same step.
 */
export async function watchFreeSpot(
  eventId: string,
  insteadOf?: string,
): Promise<EventInterestState> {
  try {
    const searchParams = insteadOf ? { insteadOf } : undefined
    return eventInterestStateSchema.parse(
      await api.put(`events/${eventId}/interest/watch`, { searchParams }).json(),
    )
  } catch (error) {
    if (isRefusedFor(error, "WATCH_LIMIT_REACHED")) {
      const details = errorDetailsOf(error, watchLimitSchema)
      if (details) throw new WatchLimitError(details.watched)
    }
    const violations = refusalOf(error, watchRuleViolationSchema)
    if (violations) throw new WatchRefusedError(violations)
    throw error
  }
}

/** Stop watching; the event stays on the list. Idempotent, never refused. */
export async function unwatchFreeSpot(eventId: string): Promise<void> {
  await api.delete(`events/${eventId}/interest/watch`)
}
