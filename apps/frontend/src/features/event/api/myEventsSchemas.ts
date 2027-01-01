import { z } from "zod"

import { eventListItemSchema } from "@/features/event/api/eventSchemas"

/** An event the person organizes; only this list holds one an administrator hid. */
export const hostedEventSchema = eventListItemSchema.extend({
  isHidden: z.boolean(),
  /** Participants the organizer may still rate; 0 when nobody or the period is not on. */
  participantsToRate: z.number().int(),
  /** The organizer sees which of their events are private. */
  visibility: z.enum(["PUBLIC", "GROUP_ONLY", "PRIVATE"]),
})

export type HostedEvent = z.infer<typeof hostedEventSchema>

export const hostedEventsPageSchema = z.object({
  items: z.array(hostedEventSchema),
  /** All events the person organizes that match the filter, not just this page. */
  total: z.number(),
})

// WITHDRAWN: the person cancelled the request or gave up the seat.
// EVENT_CANCELLED: the organizer called the event off.
// SUBSTITUTE: waits for a freed seat (ADR-0051).
export const applicationStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "SUBSTITUTE",
  "REJECTED",
  "WITHDRAWN",
  "EVENT_CANCELLED",
])

export type ApplicationStatus = z.infer<typeof applicationStatusSchema>

export const myApplicationSchema = z.object({
  status: applicationStatusSchema,
  event: eventListItemSchema,
  /**
   * The event was called off. `status` says so only to those who were still in;
   * who had left or been turned down keeps WITHDRAWN or REJECTED.
   */
  isEventCancelled: z.boolean(),
  /** The event is over and the person may still rate its organizer. */
  canRateOrganizer: z.boolean(),
})

export type MyApplication = z.infer<typeof myApplicationSchema>

/** A page of applications: waiting and approved ones to events still on first, then the rest. */
export const myApplicationsPageSchema = z.object({
  items: z.array(myApplicationSchema),
  /** All applications that match the filter, not just this page. */
  total: z.number(),
  /** Where the next page starts; null on the last one. */
  nextOffset: z.number().nullable(),
})

/**
 * Where an event on the "Zajímá mě" list stands. UPCOMING while it is on
 * (it may have started); PAST once it is over; CANCELLED when called off.
 */
export const interestedEventStateSchema = z.enum(["UPCOMING", "PAST", "CANCELLED"])

export type InterestedEventState = z.infer<typeof interestedEventStateSchema>

/**
 * An event on the person's "Zajímá mě" list: the card of the event list and
 * where it stands; whether they watch it for a free seat, whether they
 * may start to now, and where their own application to it stands (the same
 * status as under "Přihlášky"; null when they never applied).
 */
export const interestedEventSchema = eventListItemSchema.extend({
  state: interestedEventStateSchema,
  watchesFreeSpot: z.boolean(),
  canWatchFreeSpot: z.boolean(),
  applicationStatus: applicationStatusSchema.nullable(),
})

export type InterestedEvent = z.infer<typeof interestedEventSchema>

/** A page of the list: what is still on first, soonest first; then the rest, latest first. */
export const interestedEventsPageSchema = z.object({
  items: z.array(interestedEventSchema),
  /** All saved events the person may still see that match the filter. */
  total: z.number(),
})

const limitUseSchema = z.object({ count: z.number(), freeLimit: z.number() })

/** What the person has that counts to the limits without premium, beside those limits. */
export const freeLimitsSchema = z.object({ events: limitUseSchema, watching: limitUseSchema })
