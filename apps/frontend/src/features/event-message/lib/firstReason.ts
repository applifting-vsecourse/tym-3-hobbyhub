import type { EventMessageViolation } from "@/features/event-message/api/eventMessageSchemas"

// The one reason to show when there are several: what the organizer can do
// least about first.
const REASON_ORDER: EventMessageViolation[] = [
  "EVENT_CANCELLED",
  "EVENT_NOT_PUBLISHED",
  "EVENT_HIDDEN",
  "EVENT_FINISHED",
  "NO_RECIPIENTS",
  "LIMIT_REACHED",
  "RECIPIENT_NOT_PARTICIPANT",
]

export const firstReason = (violations: EventMessageViolation[]) =>
  REASON_ORDER.find((violation) => violations.includes(violation)) ?? null
