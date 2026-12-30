import { z } from "zod"

// Mirror the server-side DTOs, so the forms can tell the user before sending.
export const PARTICIPATION_REQUEST_MESSAGE_MAX = 500
export const PARTICIPATION_REQUEST_DECISION_MESSAGE_MAX = 500
// The participant's required words to the organizers on cancelling.
export const PARTICIPATION_CANCELLATION_MESSAGE_MIN = 10
export const PARTICIPATION_CANCELLATION_MESSAGE_MAX = 500

export const requestStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
  "CLOSED",
])

// Why the server refuses a new request; the same rules the panel explains.
export const joinRuleViolationSchema = z.enum([
  "EVENT_CANCELLED",
  "EVENT_NOT_HELD",
  "EVENT_FINISHED",
  "EVENT_STARTED",
  // Full, and the organizer takes no substitutes.
  "EVENT_FULL",
  // ADR-0051: full, and as many substitutes as the organizer allows.
  "SUBSTITUTES_FULL",
  "IS_ORGANIZER",
  "HAS_SEAT",
  "IS_SUBSTITUTE",
  "ALREADY_REQUESTED",
  "REJECTED_BEFORE",
  // I blocked one of the organizers, who would never see my request.
  "BLOCKED_ORGANIZER",
])

// The person's own seat: WAITLISTED while they wait as a substitute
// (ADR-0051), CANCELLED once they gave it back.
export const seatStatusSchema = z.enum(["APPROVED", "WAITLISTED", "CANCELLED"])

export const leaveSubstitutesViolationSchema = z.enum([
  "EVENT_CANCELLED",
  "EVENT_NOT_HELD",
  "EVENT_FINISHED",
  "EVENT_STARTED",
  "NOT_SUBSTITUTE",
])

export const cancelRuleViolationSchema = z.enum([
  "EVENT_CANCELLED",
  "EVENT_NOT_HELD",
  "EVENT_FINISHED",
  "EVENT_STARTED",
  "NO_SEAT",
])

export const decisionRuleViolationSchema = z.enum([
  "EVENT_CANCELLED",
  "EVENT_NOT_HELD",
  "EVENT_FINISHED",
  "EVENT_STARTED",
  "EVENT_FULL",
  "SUBSTITUTES_FULL",
  "NOT_PENDING",
  "APPLICANT_HAS_SEAT",
])

// What the organizer sees of the person asking; the request form shows the
// applicant the same.
export const applicantProfileSchema = z.object({
  name: z.string(),
  image: z.string().nullable(),
  bio: z.string().nullable(),
  hasVerifiedEmail: z.boolean(),
})

export const participationRequestSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  status: requestStatusSchema,
  message: z.string().nullable(),
  requestedAt: z.coerce.date(),
  /** The organizer's words with an approval or a rejection. */
  decisionMessage: z.string().nullable(),
})

/** What sending a request did. */
export const joinResultSchema = participationRequestSchema.extend({
  /** ADR-0051: approved at once, but as a substitute, the event being full. */
  isSubstitute: z.boolean(),
})

export const myRequestStateSchema = z.object({
  request: participationRequestSchema.nullable(),
  violations: z.array(joinRuleViolationSchema),
  seat: seatStatusSchema.nullable(),
  cancelViolations: z.array(cancelRuleViolationSchema),
  /** ADR-0056: what the organizers marked on the own seat. */
  attended: z.boolean().nullable().optional(),
  /** ADR-0051: asking now makes me a substitute, the event being full. */
  joinsAsSubstitute: z.boolean(),
  /** My place among the substitutes, from 1, while I am one. */
  substitutePosition: z.number().nullable(),
  leaveViolations: z.array(leaveSubstitutesViolationSchema),
  applicant: applicantProfileSchema,
})

export const pendingRequestSchema = participationRequestSchema.extend({
  /** The applicant, for the link to their profile. */
  userId: z.string(),
  applicant: applicantProfileSchema,
})

export const pendingRequestPageSchema = z.object({
  items: z.array(pendingRequestSchema),
  total: z.number(),
})

// The requests that ended without a seat, under the waiting ones on
// the requests tab. WITHDRAWN are the people who took their request back.
export const DECIDED_STATUSES = ["REJECTED", "WITHDRAWN"] as const
export const decidedStatusSchema = z.enum(DECIDED_STATUSES)

export const decidedRequestSchema = z.object({
  id: z.string(),
  status: decidedStatusSchema,
  /** The applicant, for the link to their profile. */
  userId: z.string(),
  message: z.string().nullable(),
  /** When the person was rejected or withdrew. */
  changedAt: z.coerce.date(),
  applicant: applicantProfileSchema,
})

export const decidedRequestPageSchema = z.object({
  items: z.array(decidedRequestSchema),
  total: z.number(),
})

// The participants tab, about seats only (ADR-0003); the substitutes wait
// for one (ADR-0051).
export const PARTICIPANT_STATUSES = ["APPROVED", "WAITLISTED", "CANCELLED"] as const

export const participantSchema = z.object({
  /** The seat. */
  id: z.string(),
  status: seatStatusSchema,
  /** Whose seat it is: the name opens their profile. */
  userId: z.string(),
  /** APPROVED: the message of the request behind the seat. CANCELLED: the words when cancelling. */
  message: z.string().nullable(),
  /** When the person got the seat, became a substitute, or gave the seat back. */
  changedAt: z.coerce.date(),
  /** WAITLISTED only: the place among all the substitutes, from 1. */
  substitutePosition: z.number().nullable(),
  /** CANCELLED only: they have asked to join again since. */
  asksAgain: z.boolean(),
  /** APPROVED only: whether they came; null until an organizer says. */
  attended: z.boolean().nullable().optional(),
  person: applicantProfileSchema,
  /** ADR-0041: whether the person has premium, for the badge. */
  isPremium: z.boolean().optional(),
})

export const participantPageSchema = z.object({
  items: z.array(participantSchema),
  total: z.number(),
})

export type RequestStatus = z.infer<typeof requestStatusSchema>
export type JoinRuleViolation = z.infer<typeof joinRuleViolationSchema>
export type DecisionRuleViolation = z.infer<typeof decisionRuleViolationSchema>
export type CancelRuleViolation = z.infer<typeof cancelRuleViolationSchema>
export type LeaveSubstitutesViolation = z.infer<typeof leaveSubstitutesViolationSchema>
export type SeatStatus = z.infer<typeof seatStatusSchema>
export type ApplicantProfile = z.infer<typeof applicantProfileSchema>
export type PendingRequest = z.infer<typeof pendingRequestSchema>
export type DecidedStatus = z.infer<typeof decidedStatusSchema>
export type DecidedRequest = z.infer<typeof decidedRequestSchema>
export type Participant = z.infer<typeof participantSchema>
export type ParticipationRequest = z.infer<typeof participationRequestSchema>
export type JoinResult = z.infer<typeof joinResultSchema>
export type MyRequestState = z.infer<typeof myRequestStateSchema>
export type RequestToJoinInput = {
  eventId: string
  message?: string
  /** The invite link of a private event. */
  invite?: string
}
export type ApprovalMode = "MANUAL" | "AUTOMATIC"
