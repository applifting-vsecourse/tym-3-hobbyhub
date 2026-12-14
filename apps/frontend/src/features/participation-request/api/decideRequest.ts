import { api } from "@/lib/api-client"
import { refusalOf } from "@/lib/apiError"

import {
  decisionRuleViolationSchema,
  participationRequestSchema,
  type DecisionRuleViolation,
  type ParticipationRequest,
} from "@/features/participation-request/api/participationRequestSchemas"

/** The server refused the decision for a reason the page can explain. */
export class DecisionRefusedError extends Error {
  constructor(readonly violations: DecisionRuleViolation[]) {
    super(violations.join(", "))
    this.name = "DecisionRefusedError"
  }
}

/** The message, optional either way, goes to the applicant (#153). */
export type DecisionInput = { eventId: string; requestId: string; message?: string }

async function decide(path: string, message?: string): Promise<ParticipationRequest> {
  try {
    return participationRequestSchema.parse(await api.post(path, { json: { message } }).json())
  } catch (error) {
    const violations = refusalOf(error, decisionRuleViolationSchema)
    if (violations) throw new DecisionRefusedError(violations)
    throw error
  }
}

export function approveRequest({ eventId, requestId, message }: DecisionInput) {
  return decide(`events/${eventId}/requests/${requestId}/approve`, message)
}

export function rejectRequest({ eventId, requestId, message }: DecisionInput) {
  return decide(`events/${eventId}/requests/${requestId}/reject`, message)
}
