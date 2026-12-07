import { z } from "zod"

/** #329: the server's `EVENT_MESSAGE_MAX_LENGTH`, in characters (code points). */
export const EVENT_MESSAGE_MAX_LENGTH = 1000

/** Why no message can go now, or why this one did not (#329); the server decides. */
export const eventMessageViolationSchema = z.enum([
  "EVENT_NOT_PUBLISHED",
  "EVENT_CANCELLED",
  "EVENT_FINISHED",
  "EVENT_HIDDEN",
  "NO_RECIPIENTS",
  "LIMIT_REACHED",
  "RECIPIENT_NOT_PARTICIPANT",
])

/** Someone the organizer may write to: an approved participant they see. */
export const messageRecipientSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
})

/** The organizers' own view of writing to the participants of one event. */
export const eventMessagingStateSchema = z.object({
  recipients: z.array(messageRecipientSchema),
  /** Empty when a message can go now. */
  violations: z.array(eventMessageViolationSchema),
  limit: z.number().int(),
  remaining: z.number().int(),
  /** When the next message may go; null while one is left. */
  nextAllowedAt: z.coerce.date().nullable(),
})

/** What the sender learns once the message went. */
export const sentEventMessageSchema = z.object({
  id: z.string(),
  createdAt: z.coerce.date(),
  recipientCount: z.number().int(),
  remaining: z.number().int(),
  nextAllowedAt: z.coerce.date().nullable(),
})

/** The body of a 400 the page can explain; a malformed body has no `violations`. */
export const eventMessageRefusalSchema = z.object({
  violations: z.array(eventMessageViolationSchema),
  nextAllowedAt: z.coerce.date().optional(),
})

export type EventMessageViolation = z.infer<typeof eventMessageViolationSchema>
export type MessageRecipient = z.infer<typeof messageRecipientSchema>
export type EventMessagingState = z.infer<typeof eventMessagingStateSchema>
export type SentEventMessage = z.infer<typeof sentEventMessageSchema>
