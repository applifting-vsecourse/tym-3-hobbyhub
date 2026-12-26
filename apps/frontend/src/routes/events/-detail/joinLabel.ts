import type { EventDetail } from "@/features/event/api/eventSchemas"
import { eventState, takesSubstitutes } from "@/features/event/lib/eventDetailFacts"
import type { MyRequestState } from "@/features/participation-request/api/participationRequestSchemas"

/**
 * ADR-0051: whether asking now makes a substitute. The server says it for
 * the signed-in; for a visitor the detail says the same.
 */
export function joinsAsSubstitute(
  event: EventDetail | undefined,
  myRequest: MyRequestState | undefined,
  now: Date,
): boolean {
  if (myRequest) return myRequest.joinsAsSubstitute
  return event !== undefined && eventState(event, now) === "full" && takesSubstitutes(event)
}

/**
 * Asking is not taking: with manual approval the seat comes only once the
 * organizer says yes; with automatic approval the server takes it at once.
 */
export function joinLabelKey(event: EventDetail | undefined, willBeSubstitute: boolean) {
  if (event?.approvalMode === "AUTOMATIC") {
    return willBeSubstitute ? "events.detail.joinAsSubstitute" : "events.detail.join"
  }
  return willBeSubstitute ? "events.detail.requestAsSubstitute" : "events.detail.requestToJoin"
}
