import type {
  JoinRuleViolation,
  MyRequestState,
} from "@/features/participation-request/api/participationRequestSchemas"

/** What the seat panel shows instead of the free seat: the person's own place in the event. */
export type OwnSeatView =
  "organizer" | "pending" | "approved" | "substitute" | "cancelled" | "rejected"

export function ownSeatView({ request, violations, seat }: MyRequestState): OwnSeatView | null {
  if (violations.includes("IS_ORGANIZER")) return "organizer"
  if (request?.status === "PENDING") return "pending"
  if (violations.includes("HAS_SEAT")) return "approved"
  // ADR-0051: the approval stands, the seat is not there yet.
  if (seat === "WAITLISTED" || violations.includes("IS_SUBSTITUTE")) return "substitute"
  if (request?.status === "REJECTED") return "rejected"
  // The seat says it, not the request. The approval stays after the
  // seat was given back (ADR-0017), and a seat may have had no request at all.
  if (seat === "CANCELLED") return "cancelled"
  if (request?.status === "APPROVED") return "approved"
  return null
}

/**
 * The organizer's words with the decision the panel shows, or null. A
 * seat given back, or one taken without a request, has nothing to quote.
 */
export function decisionMessageOf(
  { request }: MyRequestState,
  view: OwnSeatView | null,
): string | null {
  if ((view === "approved" || view === "substitute") && request?.status === "APPROVED") {
    return request.decisionMessage
  }
  if (view === "rejected" && request?.status === "REJECTED") return request.decisionMessage
  return null
}

// The event's own reasons first: they hold for everyone, so they explain best.
const REFUSAL_ORDER: JoinRuleViolation[] = [
  "EVENT_CANCELLED",
  "EVENT_NOT_HELD",
  "EVENT_FINISHED",
  "EVENT_STARTED",
  "EVENT_FULL",
  "SUBSTITUTES_FULL",
  "IS_ORGANIZER",
  "HAS_SEAT",
  "IS_SUBSTITUTE",
  "ALREADY_REQUESTED",
  "REJECTED_BEFORE",
  "BLOCKED_ORGANIZER",
]

/** The one reason to show for a refused request, or null when asking is allowed. */
export function refusalOf(violations: JoinRuleViolation[]): JoinRuleViolation | null {
  return REFUSAL_ORDER.find((violation) => violations.includes(violation)) ?? null
}
