import { api } from "@/lib/api-client"
import { refusalOf } from "@/lib/apiError"
import { withInvite } from "@/lib/eventInvite"

import {
  joinRuleViolationSchema,
  participationRequestSchema,
  type JoinRuleViolation,
  type ParticipationRequest,
  type RequestToJoinInput,
} from "@/features/participation-request/api/participationRequestSchemas"

/** The server refused the request for a reason the page can explain. */
export class JoinRefusedError extends Error {
  constructor(readonly violations: JoinRuleViolation[]) {
    super(violations.join(", "))
    this.name = "JoinRefusedError"
  }
}

export async function requestToJoin({
  eventId,
  message,
  invite,
}: RequestToJoinInput): Promise<ParticipationRequest> {
  try {
    const json = await api
      .post(`events/${eventId}/requests`, { json: { message }, ...withInvite(invite) })
      .json()
    return participationRequestSchema.parse(json)
  } catch (error) {
    const violations = refusalOf(error, joinRuleViolationSchema)
    if (violations) throw new JoinRefusedError(violations)
    throw error
  }
}
