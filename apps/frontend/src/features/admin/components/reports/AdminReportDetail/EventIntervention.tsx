import { useQuery } from "@tanstack/react-query"

import { adminEventQueryOptions } from "@/features/admin/api/adminQueryOptions"
import { AdminState } from "@/features/admin/components/AdminState"
import { EventModeration } from "@/features/admin/components/events/EventModeration"

/** #239 from a report about an event: hide it, or bring it back. */
export function EventIntervention({ eventId }: { eventId: string }) {
  const query = useQuery(adminEventQueryOptions(eventId))
  if (!query.data) return <AdminState query={query} />
  return <EventModeration detail={query.data} />
}
