import { z } from "zod"

/** The server's `DIRECT_MESSAGE_MAX_LENGTH`, in characters (code points). */
export const DIRECT_MESSAGE_MAX_LENGTH = 1000

/** Why the server refused a message the composer can explain. */
export const chatRefusalSchema = z.enum([
  "MESSAGE_LIMIT_REACHED",
  "REPLY_TARGET_NOT_FOUND",
  "ALREADY_REPLIED",
])

export const conversationPartnerSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
})

export const directMessageSchema = z.object({
  id: z.string(),
  body: z.string(),
  createdAt: z.coerce.date(),
  senderId: z.string(),
  /** The message this one answers. */
  replyTo: z.object({ id: z.string(), senderId: z.string(), body: z.string() }).nullable(),
  // Not an enum: an older message may hold a reaction no longer on offer.
  reactions: z.array(z.object({ userId: z.string(), reaction: z.string() })),
})

export const conversationSummarySchema = z.object({
  friend: conversationPartnerSchema,
  lastMessage: z.object({
    body: z.string(),
    createdAt: z.coerce.date(),
    isMine: z.boolean(),
  }),
  unreadCount: z.number().int(),
})

export const conversationPageSchema = z.object({
  items: z.array(conversationSummarySchema),
  nextOffset: z.number().int().nullable(),
})

export const directMessagePageSchema = z.object({
  friend: conversationPartnerSchema,
  /** Newest first. */
  items: z.array(directMessageSchema),
  nextBefore: z.string().nullable(),
})

export const unreadCountSchema = z.object({ count: z.number().int() })

/** What the event stream says; the client loads the rest through the API. */
export const chatMessageEventSchema = z.object({
  friendId: z.string(),
  message: directMessageSchema,
})
export const chatReadEventSchema = z.object({ friendId: z.string() })

export type ConversationPartner = z.infer<typeof conversationPartnerSchema>
export type DirectMessage = z.infer<typeof directMessageSchema>
export type ConversationSummary = z.infer<typeof conversationSummarySchema>
export type ConversationPage = z.infer<typeof conversationPageSchema>
export type DirectMessagePage = z.infer<typeof directMessagePageSchema>
