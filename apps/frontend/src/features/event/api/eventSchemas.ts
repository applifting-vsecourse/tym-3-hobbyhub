import { z } from "zod"

import { externalGroupSchema, type ExternalGroup } from "@/lib/externalGroups"
import { ratingScoreSchema } from "@/lib/ratingScore"

// Mirrors the server-side DTO, so the form can tell the user before sending.
export const EVENT_LIMITS = {
  titleMin: 3,
  titleMax: 80,
  descriptionMax: 2000,
  equipmentMax: 500,
  contributionNoteMax: 200,
  contributionMaxAmount: 99_999_999.99,
  streetMax: 200,
  cityMax: 100,
  postalCodeMax: 20,
  countryMax: 100,
  placeNameMax: 200,
  chatUrlMax: 500,
  contactMax: 200,
  accessNoteMax: 500,
  participantsLimit: 500,
  // ADR-0051: the range of `maxSubstitutes`, as the CHECK in the database.
  substitutesMin: 1,
  substitutesMax: 99,
} as const

// MANUAL: the organizer decides every request to join. AUTOMATIC: a request
// takes a free seat at once.
export const APPROVAL_MODES = ["MANUAL", "AUTOMATIC"] as const
export type ApprovalMode = (typeof APPROVAL_MODES)[number]

// ADR-0029: a place or online. Whether the exact address of a place is
// public is `isAddressPublic`. A new event is always at a place: ONLINE waits
// for a PO decision (ADR-0006).
export const VENUE_TYPES = ["PLACE", "ONLINE"] as const

// ADR-0035: what the organizer of a new event picks. GROUP_ONLY does not
// come from the form.
export const NEW_EVENT_VISIBILITIES = ["PUBLIC", "PRIVATE"] as const
export type NewEventVisibility = (typeof NEW_EVENT_VISIBILITIES)[number]

export const eventLocationSchema = z.object({
  street: z.string(),
  city: z.string(),
  postalCode: z.string(),
  country: z.string(),
  placeName: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
})

export const eventSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  equipment: z.string().nullable(),
  imageUrl: z.string().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "CANCELLED", "FINISHED", "NOT_HELD"]),
  visibility: z.enum(["PUBLIC", "GROUP_ONLY", "PRIVATE"]),
  venueType: z.enum(VENUE_TYPES),
  /** Everyone who sees the event sees its exact address. */
  isAddressPublic: z.boolean(),
  approvalMode: z.enum(APPROVAL_MODES),
  /** ADR-0051: a full event takes substitutes, at most `maxSubstitutes` (null: no limit). */
  allowsSubstitutes: z.boolean(),
  maxSubstitutes: z.number().nullable(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  publishedAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
  minParticipants: z.number(),
  maxParticipants: z.number(),
  externalOccupiedSpots: z.number(),
  /** Who the people outside the app are; only the organizers get them. */
  externalGroups: z.array(externalGroupSchema),
  approvedCount: z.number(),
  occupiedSpots: z.number(),
  missingToMinimum: z.number(),
  freeSpots: z.number(),
  fillState: z.enum(["BELOW_MINIMUM", "MINIMUM_REACHED", "FULL"]),
  contributionAmount: z.number().nullable(),
  contributionNote: z.string().nullable(),
  externalChatUrl: z.string().nullable(),
  accessNote: z.string().nullable(),
  contact: z.string().nullable(),
  location: eventLocationSchema.nullable(),
  activity: z.object({ id: z.string(), name: z.string(), icon: z.string() }),
  organizerId: z.string(),
  cancellationReason: z.string().nullable(),
  cancellationNote: z.string().nullable(),
})

export const CANCELLATION_NOTE_MAX = 500

export const cancellationReasonSchema = z.object({ id: z.string(), name: z.string() })
export const cancellationReasonsSchema = z.array(cancellationReasonSchema)
export type CancellationReason = z.infer<typeof cancellationReasonSchema>

export type CancelEventInput = {
  cancellationReasonId: string
  cancellationNote?: string
}

export type Event = z.infer<typeof eventSchema>
export type EventLocation = z.infer<typeof eventLocationSchema>

export type CreateEventInput = {
  /** PRIVATE needs premium; who may see an event never changes later. */
  visibility: NewEventVisibility
  title: string
  activityId: string
  description: string
  equipment?: string
  /** Everyone sees the exact address, or only the people with a seat. */
  isAddressPublic: boolean
  approvalMode: ApprovalMode
  /** ADR-0051: switching them off or lowering the maximum sends no substitute away. */
  allowsSubstitutes: boolean
  /** Null: no limit. */
  maxSubstitutes: number | null
  /** ISO date-time strings. */
  startAt: string
  endAt: string
  /** Left out for an online event. */
  location?: {
    street: string
    city: string
    postalCode: string
    country: string
    placeName?: string
    /** Both or neither. */
    latitude?: number
    longitude?: number
  }
  minParticipants: number
  maxParticipants: number
  externalOccupiedSpots: number
  /** Replaces the whole composition outside the app. */
  externalGroups?: ExternalGroup[]
  contributionAmount?: number
  contributionNote?: string
  /** Shown to approved participants only. */
  externalChatUrl?: string
  /** How to get in: only the organizers and the approved participants see it. */
  accessNote?: string
  contact?: string
  /** An id of the app's covers or an own WebP data URL; null (an edit) removes the photo, left out keeps it. */
  imageUrl?: string | null
}

/**
 * An edit also says the kind of venue: an online event cannot be
 * created yet, but one that exists can be edited, and keeps its kind. A new
 * event is always at a place, so the API refuses the field there.
 */
export type UpdateEventInput = Omit<CreateEventInput, "visibility"> & {
  venueType: Event["venueType"]
}

/** What the form hands over: each page sends the part its endpoint takes. */
export type EventFormInput = CreateEventInput & UpdateEventInput

export const eventListItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  imageUrl: z.string().nullable(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  venueType: z.enum(VENUE_TYPES),
  /** Whether the organizer made the exact address public. */
  isAddressPublic: z.boolean(),
  // Only approximate: the API sends no street here, and no name unless the
  // address is public.
  placeName: z.string().nullable(),
  district: z.string().nullable(),
  city: z.string().nullable(),
  level: z.string().nullable(),
  // Where the event goes on a map: exact for a public address, the middle of an
  // area for a hidden one (ADR-0033); null without a known position.
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  /** Set when the position is only approximate: the radius in metres of the area holding the place. */
  approximateRadiusM: z.number().nullable(),
  /** Straight-line km from the visitor; only when the list was asked for by position. */
  distanceKm: z.number().nullable(),
  // Key of the icon in `ACTIVITIES`; unknown keys are possible.
  activity: z.object({ id: z.string(), name: z.string(), icon: z.string() }),
  /** People needed for the event to happen. */
  minParticipants: z.number(),
  maxParticipants: z.number(),
  takenCount: z.number(),
  organizerName: z.string(),
  /** ADR-0041: the organizer has premium, for the badge by their name; a visitor is not told. */
  isOrganizerPremium: z.boolean().optional(),
  /** The public group that organizes the event, if any. */
  group: z.object({ id: z.string(), name: z.string() }).nullable(),
  /** Per seat in CZK, information only. */
  contributionAmount: z.number().nullable(),
  /**
   * Its organizer paid to have it sent to people; every page that shows
   * it says so (visibility matrix).
   */
  isPromoted: z.boolean(),
  /** Topped by its organizer, so first in the lists; marked as paid promotion too. */
  isTopped: z.boolean(),
})

export const eventListSchema = z.object({
  items: z.array(eventListItemSchema),
  /** All upcoming public events, not just this page. */
  total: z.number(),
  /** With a radius filter: events left out because they have no known position. */
  withoutLocationCount: z.number().optional(),
})

export type EventListItem = z.infer<typeof eventListItemSchema>

export const participantStatsSchema = z.object({
  /**
   * People the figures rest on (ADR-0039): those outside the app the organizer
   * described, and registered participants once there are three of them.
   */
  included: z.number(),
  /** All taken seats, including people outside the app. */
  total: z.number(),
  medianAge: z.number().nullable(),
  /**
   * How many of `included` the median rests on: the registered participants
   * once there are three, the people outside the app until then, never both.
   */
  medianAgeIncluded: z.number(),
  /** Adds up to `total`: people without a known gender count as unknown. */
  gender: z.object({ male: z.number(), female: z.number(), unknown: z.number() }).nullable(),
})

/** A friend on an event, with only what their public profile shows. */
export const eventFriendSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
})

export type EventFriend = z.infer<typeof eventFriendSchema>

export const eventDetailSchema = eventListItemSchema.extend({
  /**
   * ADR-0041: whether the main organizer has premium, for the badge by
   * their name. Only for the signed-in; absent for a visitor.
   */
  isOrganizerPremium: z.boolean().optional(),
  description: z.string(),
  equipment: z.string().nullable(),
  contributionNote: z.string().nullable(),
  status: z.enum(["PUBLISHED", "CANCELLED", "FINISHED", "NOT_HELD"]),
  approvalMode: z.enum(APPROVAL_MODES),
  /** ADR-0051: everyone sees how many substitutes wait; who they are only the organizers. */
  allowsSubstitutes: z.boolean(),
  maxSubstitutes: z.number().nullable(),
  substituteCount: z.number(),
  /** Lets the page offer editing to the organizer. */
  organizerId: z.string(),
  /**
   * GROUP_ONLY: only its group's members and those holding a seat see
   * it. PRIVATE: those on it and whoever has the invite link.
   */
  visibility: z.enum(["PUBLIC", "GROUP_ONLY", "PRIVATE"]),
  cancellationReason: z.string().nullable(),
  cancellationNote: z.string().nullable(),
  /** Null until enough participants are included, and for whoever may not have it. */
  stats: participantStatsSchema.nullable(),
  /**
   * VISIBLE: the viewer gets the composition, or waits for enough people.
   * LOCKED: there is one, premium would show it; its numbers are not sent.
   * NOT_OFFERED: nothing to say to this viewer, e.g. they see the names.
   */
  statsAccess: z.enum(["VISIBLE", "LOCKED", "NOT_OFFERED"]),
  /** Included participants needed before the server shows stats. */
  statsMinParticipants: z.number(),
  /**
   * Why an administrator hid the event. Only its organizers ever get a
   * hidden event, so anyone else always sees null.
   */
  hiddenReason: z.string().nullable(),
  /** The participants' revealed ratings; both null below three. */
  rating: ratingScoreSchema,
  /**
   * The exact address, when the organizer made it public; null when
   * only the people with a seat get it, from the participant info.
   */
  location: eventLocationSchema.nullable(),
  /**
   * My friends who go to the event or organize it (after its end: who
   * were there), by name. Only for a signed-in viewer, and only friends who
   * let friends see it; absent for a visitor.
   */
  friends: z.array(eventFriendSchema).optional(),
})

export type EventDetail = z.infer<typeof eventDetailSchema>

/** A card of a group's event; a cancelled one stays in the list. */
export const groupEventSchema = eventListItemSchema.extend({
  status: z.enum(["PUBLISHED", "CANCELLED", "FINISHED", "NOT_HELD"]),
  visibility: z.enum(["PUBLIC", "GROUP_ONLY"]),
})

export const groupEventPageSchema = z.object({
  items: z.array(groupEventSchema),
  /** All the events of the period, not just this page. */
  total: z.number(),
  /** A non-member's past: how many group-only events there were, nothing else. */
  hiddenCount: z.number().optional(),
})

export type GroupEvent = z.infer<typeof groupEventSchema>

/** Not over yet, soonest first; or over, newest first. */
export const GROUP_EVENT_PERIODS = ["upcoming", "past"] as const
export type GroupEventPeriod = (typeof GROUP_EVENT_PERIODS)[number]

/**
 * What only the organizers and approved participants get: the exact
 * address and the ways to reach the organizer. Not part of the public detail.
 */
export const participantInfoSchema = z.object({
  venueType: z.enum(VENUE_TYPES),
  location: eventLocationSchema.nullable(),
  organizerName: z.string(),
  // Rendered as a link: only web addresses, whatever an old row may hold.
  externalChatUrl: z
    .string()
    .refine((url) => /^https?:\/\//i.test(url))
    .nullable(),
  contact: z.string().nullable(),
  accessNote: z.string().nullable(),
})

export type ParticipantInfo = z.infer<typeof participantInfoSchema>

/** A page of one friend's events on their profile. */
export const personEventPageSchema = z.object({
  items: z.array(eventListItemSchema),
  /** All the events of the period, not just this page. */
  total: z.number().int(),
  /** Where the next page starts; null on the last one. */
  nextOffset: z.number().int().nullable(),
})

export type PersonEventPage = z.infer<typeof personEventPageSchema>

/** An upcoming event of my friends, with which of them go or organize it. */
export const friendsEventSchema = z.object({
  event: eventListItemSchema,
  friends: z.array(eventFriendSchema),
})

export type FriendsEvent = z.infer<typeof friendsEventSchema>

export const friendsEventPageSchema = z.object({
  items: z.array(friendsEventSchema),
  total: z.number().int(),
  nextOffset: z.number().int().nullable(),
})
