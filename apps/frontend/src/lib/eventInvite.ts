import { z } from "zod"

/**
 * #301, ADR-0035: the token of a private event's invite link, as it comes in
 * the page's address (`?invite=…`). Anything that cannot be one is dropped, so
 * it never reaches a header.
 */
export const inviteSearchSchema = z.object({
  invite: z
    .string()
    .regex(/^[\w-]{1,100}$/)
    .optional()
    .catch(undefined),
})

/** Options of an API call made with an invite link: a header, so it stays out of logged addresses. */
export const withInvite = (invite: string | undefined) =>
  invite ? { headers: { "X-Event-Invite": invite } } : {}
