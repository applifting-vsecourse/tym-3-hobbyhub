import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { eventKeys } from "@/features/event/api/eventKeys"

// #301, ADR-0035: the invite link of a private event. Only its organizers get
// it; to anyone else the event does not exist.

/** `token` is null while the link is off. */
const inviteLinkSchema = z.object({ token: z.string().nullable() })

export const inviteLinkQueryOptions = (eventId: string, userId: string) =>
  queryOptions({
    queryKey: eventKeys.inviteLink(eventId, userId),
    queryFn: async () =>
      inviteLinkSchema.parse(await api.get(`events/${eventId}/invite-link`).json()),
  })

/** A new link; the old one stops working at once. */
export const renewInviteLink = async (eventId: string) =>
  inviteLinkSchema.parse(await api.post(`events/${eventId}/invite-link`).json())

export const disableInviteLink = async (eventId: string) => {
  await api.delete(`events/${eventId}/invite-link`)
}
