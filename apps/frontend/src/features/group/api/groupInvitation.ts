import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api, HTTPError } from "@/lib/api-client"

import { groupKeys } from "@/features/group/api/groupKeys"

/**
 * #296, ADR-0036: what the signed-in person's invitation to a group means for
 * them. NONE: nothing to show; VALID: may be accepted or declined; INVALID:
 * used, replaced or expired; NOT_FOR_YOU: for another account;
 * EMAIL_NOT_VERIFIED: theirs once the e-mail is verified.
 */
export const GROUP_INVITATION_STATES = [
  "NONE",
  "VALID",
  "INVALID",
  "NOT_FOR_YOU",
  "EMAIL_NOT_VERIFIED",
] as const

export const myGroupInvitationSchema = z.object({
  state: z.enum(GROUP_INVITATION_STATES),
  expiresAt: z.coerce.date().nullable(),
})

export type MyGroupInvitation = z.infer<typeof myGroupInvitationSchema>

/** Why an admin could not invite the person. */
export const INVITE_VIOLATIONS = ["GROUP_CANCELLED", "IS_MEMBER", "BLOCKED", "DAILY_LIMIT"] as const
export type InviteViolation = (typeof INVITE_VIOLATIONS)[number]

/** The same limit as the server's, for the address typed in. */
export const GROUP_INVITATION_EMAIL_MAX = 320

const refusalSchema = z.object({ violations: z.array(z.string()) })

/** The `violations` of a 400, or null for any other failure. */
export function refusalOf(error: unknown): string[] | null {
  if (!(error instanceof HTTPError) || error.response.status !== 400) return null
  // ky has already read the body into `error.data`.
  const refusal = refusalSchema.safeParse(error.data)
  return refusal.success ? refusal.data.violations : null
}

/** A header, so the token stays out of logged addresses (like an event's invite link). */
const withGroupInvite = (invite: string | undefined) =>
  invite ? { headers: { "X-Group-Invite": invite } } : {}

/**
 * Only for a signed-in user. Under the group's detail, so accepting refreshes
 * the membership and the member count with it. Per user and link, so the next
 * person on this device never sees the previous one's invitation.
 */
export const myGroupInvitationQueryOptions = (
  groupId: string,
  userId: string,
  invite: string | undefined,
) =>
  queryOptions({
    queryKey: [...groupKeys.detail(groupId), "invitation", userId, invite ?? null] as const,
    queryFn: async () =>
      myGroupInvitationSchema.parse(
        await api.get(`groups/${groupId}/invitations/mine`, withGroupInvite(invite)).json(),
      ),
  })

/** A person found in the search goes by id; anyone else by the address typed in. */
export type Invitee = { userId: string } | { email: string }

export async function inviteToGroup(groupId: string, invitee: Invitee): Promise<void> {
  await api.post(`groups/${groupId}/invitations`, { json: invitee })
}

export async function acceptGroupInvitation(groupId: string, invite?: string): Promise<void> {
  await api.post(`groups/${groupId}/invitations/mine/accept`, withGroupInvite(invite))
}

export async function declineGroupInvitation(groupId: string, invite?: string): Promise<void> {
  await api.post(`groups/${groupId}/invitations/mine/decline`, withGroupInvite(invite))
}
