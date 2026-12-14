import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { withInvite } from "@/lib/eventInvite"

import { eventKeys } from "@/features/event/api/eventKeys"
import { eventDetailSchema } from "@/features/event/api/eventSchemas"

/**
 * `viewerId` is who is signed in, or null: the answer depends on it.
 * `invite` is the invite link of a private event they came with.
 */
export const eventDetailQueryOptions = (id: string, viewerId: string | null, invite?: string) =>
  queryOptions({
    queryKey: eventKeys.detailFor(id, viewerId, invite),
    queryFn: async () =>
      eventDetailSchema.parse(await api.get(`events/${id}`, withInvite(invite)).json()),
  })
