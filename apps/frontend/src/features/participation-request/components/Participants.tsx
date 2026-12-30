import { PARTICIPANT_STATUSES } from "@/features/participation-request/api/participationRequestSchemas"
import { ParticipantsSection } from "@/features/participation-request/components/Participants/ParticipantsSection"
import {
  decisionLockOf,
  type ManagedEventOverview,
} from "@/features/participation-request/lib/requestDecision"

/**
 * Účastníci: the seats only, never the requests (ADR-0003).
 * Who comes, with the seats outside the app, and who gave their seat back,
 * with their words to the organizers. Between them the substitutes, in the order
 * they get a freed seat (ADR-0051).
 */
export function Participants({
  event,
  now = new Date(),
}: {
  event: ManagedEventOverview
  now?: Date
}) {
  const isAttendanceOpen =
    event.status !== "CANCELLED" && event.status !== "NOT_HELD" && event.startAt <= now
  const canMoveSubstitutes = decisionLockOf(event, new Date()) === null

  return (
    <div className="flex flex-col gap-8">
      {PARTICIPANT_STATUSES.map((status) => (
        <ParticipantsSection
          key={status}
          eventId={event.id}
          status={status}
          isAttendanceOpen={isAttendanceOpen}
          externalOccupied={status === "APPROVED" ? event.externalOccupied : 0}
          canMoveSubstitutes={status === "WAITLISTED" && canMoveSubstitutes}
        />
      ))}
    </div>
  )
}
