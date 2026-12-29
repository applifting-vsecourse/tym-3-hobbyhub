import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { withInvite } from "@/lib/eventInvite"

import { eventStatisticsKeys } from "@/features/event-statistics/api/eventStatisticsKeys"
import { eventStatisticsSchema } from "@/features/event-statistics/api/eventStatisticsSchemas"

/** Only for the main organizer with premium: anyone else is refused. */
export const eventStatisticsQueryOptions = (eventId: string, userId: string) =>
  queryOptions({
    queryKey: eventStatisticsKeys.event(eventId, userId),
    queryFn: async () =>
      eventStatisticsSchema.parse(await api.get(`events/${eventId}/statistics`).json()),
  })

/** One open of the detail. The server keeps the number, never who it was. */
export async function countEventView(eventId: string, invite?: string): Promise<void> {
  await api.post(`events/${eventId}/views`, withInvite(invite))
}
