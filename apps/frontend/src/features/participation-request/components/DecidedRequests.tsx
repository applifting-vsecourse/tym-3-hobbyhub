import { DECIDED_STATUSES } from "@/features/participation-request/api/participationRequestSchemas"
import { DecidedSection } from "@/features/participation-request/components/DecidedRequests/DecidedSection"

/**
 * Zamítnuté a stažené žádosti (F-05.6): the requests that ended without a
 * seat, under the waiting ones on the requests tab, the latest change first.
 */
export function DecidedRequests({ eventId }: { eventId: string }) {
  return (
    <div className="flex flex-col gap-8">
      {DECIDED_STATUSES.map((status) => (
        <DecidedSection
          key={status}
          eventId={eventId}
          status={status}
        />
      ))}
    </div>
  )
}
