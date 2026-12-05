import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { withInvite } from "@/lib/eventInvite"

import { participationRequestKeys } from "@/features/participation-request/api/participationRequestKeys"
import { myRequestStateSchema } from "@/features/participation-request/api/participationRequestSchemas"

/** `invite` is the invite link of a private event they came with (#301). */
export const myRequestQueryOptions = (eventId: string, userId: string, invite?: string) =>
  queryOptions({
    queryKey: participationRequestKeys.mineWith(eventId, userId, invite),
    queryFn: async () =>
      myRequestStateSchema.parse(
        await api.get(`events/${eventId}/requests/mine`, withInvite(invite)).json(),
      ),
  })
