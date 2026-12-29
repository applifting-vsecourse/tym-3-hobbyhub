import { z } from "zod"

import { groupRoleSchema } from "@/features/group/api/groupSchemas"

// Mirror the server-side DTOs, so the forms can tell the user before sending.
export const MEMBERSHIP_REQUEST_MESSAGE_MAX = 500
export const MEMBERSHIP_DECISION_MESSAGE_MAX = 500

export const membershipRequestStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
  "CLOSED",
])

// Why the server refuses a new request; the same rules the panel explains.
export const membershipRuleViolationSchema = z.enum([
  "IS_MEMBER",
  "ALREADY_REQUESTED",
  "REJECTED_BEFORE",
  // I blocked the owner or an admin, who would never see my request.
  "BLOCKED_ADMIN",
])

// Why an admin cannot decide a request now.
export const membershipDecisionViolationSchema = z.enum([
  "GROUP_CANCELLED",
  "NOT_PENDING",
  "APPLICANT_IS_MEMBER",
])

export const membershipRequestSchema = z.object({
  id: z.string(),
  groupId: z.string(),
  status: membershipRequestStatusSchema,
  message: z.string().nullable(),
  requestedAt: z.coerce.date(),
  /** The admins' words with an approval or a rejection. */
  decisionMessage: z.string().nullable(),
})

/** What the admins see of the person asking. */
export const applicantSchema = z.object({
  name: z.string(),
  image: z.string().nullable(),
  bio: z.string().nullable(),
  hasVerifiedEmail: z.boolean(),
})

export const myMembershipRequestStateSchema = z.object({
  request: membershipRequestSchema.nullable(),
  violations: z.array(membershipRuleViolationSchema),
  /** What the admins will see of the user; the request form shows them the same. */
  applicant: applicantSchema,
})

export const pendingMembershipRequestSchema = membershipRequestSchema.extend({
  applicant: applicantSchema,
})

export const groupMemberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  image: z.string().nullable(),
  role: groupRoleSchema,
  joinedAt: z.coerce.date(),
})

/**
 * A member in the list of members, with my friendship to them (`none`
 * for me); the same values as the friendship feature's.
 */
export const groupMemberListItemSchema = groupMemberSchema.extend({
  relation: z.enum(["none", "request_sent", "request_received", "friends"]),
  /** ADR-0041: whether the member has premium, for the badge. */
  isPremium: z.boolean().optional(),
})

// The applicant's own view of a request. GROUP_CANCELLED is a waiting
// request on a cancelled group, which nobody will decide any more.
export const myMembershipRequestStatusSchema = z.enum([
  ...membershipRequestStatusSchema.options,
  "GROUP_CANCELLED",
])

export const myMembershipRequestSchema = z.object({
  id: z.string(),
  status: myMembershipRequestStatusSchema,
  message: z.string().nullable(),
  requestedAt: z.coerce.date(),
  decidedAt: z.coerce.date().nullable(),
  decisionMessage: z.string().nullable(),
  group: z.object({
    id: z.string(),
    name: z.string(),
    /** False once the group was cancelled: its page is gone. */
    isOpen: z.boolean(),
  }),
})

/**
 * The overview's sections, each paged on its own. `pending`: still to be
 * decided. `history`: rejected, withdrawn, or waiting on a cancelled group.
 */
export type MyMembershipRequestSection = "pending" | "history"

export const myMembershipRequestPageSchema = z.object({
  items: z.array(myMembershipRequestSchema),
  nextCursor: z.string().nullable(),
})

// Why the server refuses a request or a decision.
export const membershipViolationSchema = z.union([
  membershipRuleViolationSchema,
  membershipDecisionViolationSchema,
])

export type MembershipRequest = z.infer<typeof membershipRequestSchema>
export type MembershipRuleViolation = z.infer<typeof membershipRuleViolationSchema>
export type MembershipDecisionViolation = z.infer<typeof membershipDecisionViolationSchema>
export type MyMembershipRequestState = z.infer<typeof myMembershipRequestStateSchema>
export type ApplicantProfile = z.infer<typeof applicantSchema>
export type PendingMembershipRequest = z.infer<typeof pendingMembershipRequestSchema>
export type GroupMember = z.infer<typeof groupMemberSchema>
export type GroupMemberListItem = z.infer<typeof groupMemberListItemSchema>
export type MyMembershipRequest = z.infer<typeof myMembershipRequestSchema>
