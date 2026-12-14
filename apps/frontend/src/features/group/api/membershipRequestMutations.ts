import { api } from "@/lib/api-client"
import { refusalOf } from "@/lib/apiError"

import {
  membershipRequestSchema,
  membershipViolationSchema,
  type MembershipDecisionViolation,
  type MembershipRequest,
  type MembershipRuleViolation,
} from "@/features/group/api/membershipRequestSchemas"

/** The server refused for a reason the page can explain. */
export class MembershipRefusedError extends Error {
  constructor(readonly violations: (MembershipRuleViolation | MembershipDecisionViolation)[]) {
    super(violations.join(", "))
    this.name = "MembershipRefusedError"
  }
}

// A 400 with `violations` becomes a MembershipRefusedError; anything else stays.
async function withRefusal<T>(send: () => Promise<T>): Promise<T> {
  try {
    return await send()
  } catch (error) {
    const violations = refusalOf(error, membershipViolationSchema)
    if (violations) throw new MembershipRefusedError(violations)
    throw error
  }
}

export function requestMembership(input: {
  groupId: string
  message?: string
}): Promise<MembershipRequest> {
  return withRefusal(async () =>
    membershipRequestSchema.parse(
      await api
        .post(`groups/${input.groupId}/requests`, { json: { message: input.message } })
        .json(),
    ),
  )
}

export async function withdrawMembershipRequest(groupId: string): Promise<void> {
  await api.delete(`groups/${groupId}/requests/mine`)
}

export type MembershipDecisionKind = "approve" | "reject"

/** The message, optional either way, goes to the applicant (#153). */
export type MembershipDecision = {
  groupId: string
  requestId: string
  decision: MembershipDecisionKind
  message?: string
}

export function decideMembershipRequest(input: MembershipDecision): Promise<MembershipRequest> {
  const url = `groups/${input.groupId}/requests/${input.requestId}/${input.decision}`
  return withRefusal(async () =>
    membershipRequestSchema.parse(await api.post(url, { json: { message: input.message } }).json()),
  )
}
