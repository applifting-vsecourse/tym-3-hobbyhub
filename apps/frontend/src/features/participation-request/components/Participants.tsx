import { PARTICIPANT_STATUSES } from "@/features/participation-request/api/participationRequestSchemas"
import { ParticipantsSection } from "@/features/participation-request/components/Participants/ParticipantsSection"
import type { ManagedEventOverview } from "@/features/participation-request/lib/requestDecision"

/**
 * Účastníci (F-05.6, F-06.4): the seats only, never the requests (ADR-0003).
 * Who comes, with the seats outside the app, and who gave their seat back,
 * with their words to the organizers.
 */
export function Participants({ event }: { event: ManagedEventOverview }) {
  return (
    <div className="flex flex-col gap-8">
      {PARTICIPANT_STATUSES.map((status) => (
        <ParticipantsSection
          key={status}
          eventId={event.id}
          status={status}
          externalOccupied={status === "APPROVED" ? event.externalOccupied : 0}
        />
      ))}
    </div>
  )
}
