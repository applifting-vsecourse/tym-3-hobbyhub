import { z } from "zod"

// Mirror of the server's NotificationResponseDto (ADR-0015): the type
// and the data, never the text. The client writes the sentence.
export const notificationTypeSchema = z.enum([
  "NEW_REQUESTS",
  "PARTICIPANT_CANCELLED",
  "REQUEST_DECIDED",
  "CONFIRMATION_PROMPT",
  "SPOT_AVAILABLE",
  "GROUP_INVITATION",
  "EVENT_BOARD",
  "ONBOARDING_SERIES",
  "MONTHLY_RECOMMENDATION",
  "EVENT_CHANGED",
  "EVENT_CANCELLED",
  "EVENT_HIDDEN",
  "EVENT_RESTORED",
  // A report the recipient filed was dealt with; says nothing of how.
  "REPORT_RESOLVED",
  "EVENT_REMINDER",
  "HOSTED_EVENT_REMINDER",
  // The rating period of an event one went to, or organized, is on.
  "RATING_PROMPT",
  "HOSTED_RATING_PROMPT",
  "FRIEND_REQUEST",
  "FRIEND_REQUEST_ACCEPTED",
  // A paid invitation to an event the recipient may like.
  "EVENT_PROMOTED",
  // ADR-0042: the recipient's own premium.
  "PREMIUM_PAID",
  "PREMIUM_RENEWED",
  "PREMIUM_RENEWAL_FAILED",
  "PREMIUM_ENDING",
  "PREMIUM_CARD_CHANGED",
  // Both chose "Chci hrát spolu" in Najdi parťáka and are friends now.
  "PARTNER_MATCH",
  // An organizer wrote to the participants; the words are in `message`.
  "EVENT_MESSAGE",
  // ADR-0051: a freed seat went to the first substitute; the substitute
  // hears it is theirs, the organizers who took it.
  "SUBSTITUTE_PROMOTED",
  "SUBSTITUTE_TOOK_SEAT",
])

// The kinds the notification page filters by, as the server names them
// (NOTIFICATION_KINDS). Which types each holds is the server's business: the
// client sends the kind, the server filters (`domain/notification.ts`).
export const notificationKindSchema = z.enum(["requests", "events", "groups", "other"])
export const NOTIFICATION_KINDS = notificationKindSchema.options

export const decisionSchema = z.enum(["APPROVED", "REJECTED"])
export const eventChangeSchema = z.enum(["TIME", "PLACE"])

// Which reminder before the start, the start it was for, and for the
// organizers how full the event was when it went out.
export const reminderSchema = z.object({
  kind: z.enum(["DAY", "TWO_HOURS"]),
  startsAt: z.coerce.date(),
  occupancy: z
    .object({
      occupiedSpots: z.number(),
      maxParticipants: z.number(),
      missingToMinimum: z.number(),
    })
    .nullable(),
})

// The first call two hours after the end, or the last day of the
// rating period, and until when one may rate.
export const ratingPromptSchema = z.object({
  kind: z.enum(["FIRST", "LAST_CALL"]),
  deadline: z.coerce.date(),
})

// The friend request a notification is about, and where it stands now.
export const friendRequestStatusSchema = z.enum(["PENDING", "ACCEPTED", "REJECTED", "WITHDRAWN"])

export const notificationSchema = z.object({
  id: z.string(),
  type: notificationTypeSchema,
  createdAt: z.coerce.date(),
  readAt: z.coerce.date().nullable(),
  actor: z.object({ id: z.string(), name: z.string() }).nullable(),
  event: z.object({ id: z.string(), title: z.string() }).nullable(),
  group: z.object({ id: z.string(), name: z.string() }).nullable(),
  friendRequest: z.object({ id: z.string(), status: friendRequestStatusSchema }).nullable(),
  decision: decisionSchema.nullable(),
  /** REQUEST_DECIDED: the event was full, so the approval made a substitute. */
  asSubstitute: z.boolean().default(false),
  /**
   * The words of the organizer (REQUEST_DECIDED, EVENT_MESSAGE) or of the
   * participant who cancelled. Plain text: never rendered as HTML.
   */
  message: z.string().nullable(),
  changes: z.array(eventChangeSchema),
  /** EVENT_HIDDEN: why an administrator hid it; only the organizers' copy has it. */
  reason: z.string().nullable(),
  reminder: reminderSchema.nullable(),
  ratingPrompt: ratingPromptSchema.nullable().default(null),
  /** Until when the recipient's premium runs; never the amount nor the card. */
  premiumUntil: z.coerce.date().nullable().default(null),
  /**
   * SPOT_AVAILABLE, to someone with premium who heard first: when the others
   * hear about the seat.
   */
  othersToldAt: z.coerce.date().nullable().default(null),
})

export const notificationPageSchema = z.object({
  items: z.array(notificationSchema),
  total: z.number(),
})

export const notificationCountSchema = z.object({ count: z.number() })

export type NotificationType = z.infer<typeof notificationTypeSchema>
export type NotificationKind = z.infer<typeof notificationKindSchema>
export type Notification = z.infer<typeof notificationSchema>
export type NotificationPage = z.infer<typeof notificationPageSchema>
