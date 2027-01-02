import { z } from "zod"

import { eventListItemSchema } from "@/features/event/api/eventSchemas"

const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    /** Everything on the list, not just this page. */
    total: z.number(),
    /** Where the next page starts; null on the last one. */
    nextOffset: z.number().nullable(),
  })

/** An administrator hid the event, or it is private; only its host gets true. */
const hostMarks = { isHidden: z.boolean(), isPrivate: z.boolean() }

/** Only the members of its group may open it; only its host gets true. */
const isGroupOnly = z.boolean()

/**
 * Where the person stands on an event ahead of them. HOST organizes it; the rest
 * is their own application, SUBSTITUTE waits for a freed seat (ADR-0051).
 */
export const upcomingStatusSchema = z.enum(["HOST", "APPROVED", "SUBSTITUTE", "PENDING"])

export type UpcomingStatus = z.infer<typeof upcomingStatusSchema>

export const upcomingEventSchema = z.object({
  status: upcomingStatusSchema,
  event: eventListItemSchema,
  ...hostMarks,
  isGroupOnly,
  /** Requests waiting for the host to decide; 0 to anyone else. */
  pendingRequestCount: z.number().int(),
  /** It starts soon and people are missing to its minimum; only its host gets true. */
  needsPeople: z.boolean(),
  /** They may have it promoted and topped, premium aside: its main organizer, while it is public. */
  canBoost: z.boolean(),
})

export type UpcomingEvent = z.infer<typeof upcomingEventSchema>

/** What is ahead of the person, soonest first. */
export const upcomingEventsPageSchema = pageOf(upcomingEventSchema)

// WITHDRAWN: the person cancelled the request or gave up the seat.
// EVENT_CANCELLED: the organizer called the event off.
export const applicationStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "SUBSTITUTE",
  "REJECTED",
  "WITHDRAWN",
  "EVENT_CANCELLED",
])

export type ApplicationStatus = z.infer<typeof applicationStatusSchema>

export const pastEventSchema = z.object({
  isHost: z.boolean(),
  /** How the person's application ended; null on an event they organized. */
  status: applicationStatusSchema.nullable(),
  event: eventListItemSchema,
  /**
   * The event was called off. `status` says so only to those who were still in;
   * who had left or been turned down keeps WITHDRAWN or REJECTED.
   */
  isEventCancelled: z.boolean(),
  ...hostMarks,
  /** The person may still rate the organizer. */
  canRateOrganizer: z.boolean(),
  /** Participants the organizer may still rate; 0 when nobody or the period is not on. */
  participantsToRate: z.number().int(),
})

export type PastEvent = z.infer<typeof pastEventSchema>

/** The person's history, latest first. */
export const pastEventsPageSchema = pageOf(pastEventSchema)

export const reminderSchema = z.object({
  kind: z.enum([
    "JOIN_REQUESTS",
    "MISSING_PEOPLE",
    "FREED_SEAT",
    "RATE_ORGANIZER",
    "RATE_PARTICIPANTS",
  ]),
  /** The waiting requests, the people missing, or the participants to rate; 1 otherwise. */
  count: z.number().int(),
  event: eventListItemSchema,
  isPrivate: z.boolean(),
  isGroupOnly,
  canBoost: z.boolean(),
})

/** One thing that waits for the person. */
export type Reminder = z.infer<typeof reminderSchema>

export const remindersSchema = z.object({ items: z.array(reminderSchema) })

/**
 * An event on the "Uložené" list: the card of the event list, whether the person
 * watches it for a free seat, whether one is there for them now, and whether they
 * may start to watch.
 */
export const savedEventSchema = eventListItemSchema.extend({
  watchesFreeSpot: z.boolean(),
  hasFreedSpot: z.boolean(),
  canWatchFreeSpot: z.boolean(),
})

export type SavedEvent = z.infer<typeof savedEventSchema>

/** What the person still decides about: a freed seat first, then the watched, then the soonest. */
export const savedEventsPageSchema = pageOf(savedEventSchema)

const limitUseSchema = z.object({ count: z.number(), freeLimit: z.number() })

/** What the person has that counts to the limits without premium, beside those limits. */
export const freeLimitsSchema = z.object({ events: limitUseSchema, watching: limitUseSchema })
