import { z } from "zod"

/** The server's limits of a poll, in options and in characters of one. */
export const POLL_MIN_OPTIONS = 2
export const POLL_MAX_OPTIONS = 6
export const POLL_OPTION_MAX_LENGTH = 100

export const boardReactionSchema = z.object({
  emoji: z.string(),
  count: z.number().int(),
  isMine: z.boolean(),
})

export const boardPollSchema = z.object({
  options: z.array(z.object({ id: z.string(), label: z.string(), count: z.number().int() })),
  myOptionId: z.string().nullable(),
})

export const boardMessageSchema = z.object({
  id: z.string(),
  createdAt: z.coerce.date(),
  editedAt: z.coerce.date().nullable(),
  body: z.string(),
  /** Null once the organizer deleted their account. */
  sender: z
    .object({
      id: z.string(),
      name: z.string(),
      image: z.string().nullable(),
      isMainOrganizer: z.boolean(),
    })
    .nullable(),
  /** Said to the organizers only. */
  isForPicked: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  reactions: z.array(boardReactionSchema),
  poll: boardPollSchema.nullable(),
})

export const boardPageSchema = z.object({
  items: z.array(boardMessageSchema),
  total: z.number().int(),
  isOrganizer: z.boolean(),
  /** Whether reactions and votes are taken now. */
  isOpen: z.boolean(),
})

export type BoardReaction = z.infer<typeof boardReactionSchema>
export type BoardPoll = z.infer<typeof boardPollSchema>
export type BoardMessage = z.infer<typeof boardMessageSchema>
export type BoardPage = z.infer<typeof boardPageSchema>
