import { z } from "zod"

// The landing page's own view of `GET /landing`. Features do not share
// schemas, so this holds only what the landing cards show; the server sends
// the full list item and zod drops the rest.

export const landingEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  imageUrl: z.string().nullable(),
  startAt: z.coerce.date(),
  venueType: z.string(),
  // No name of a place whose address is not public.
  placeName: z.string().nullable(),
  district: z.string().nullable(),
  city: z.string().nullable(),
  level: z.string().nullable(),
  // Key of the icon in `ACTIVITIES`; unknown keys are possible.
  activity: z.object({ icon: z.string() }),
  minParticipants: z.number(),
  maxParticipants: z.number(),
  takenCount: z.number(),
  organizerName: z.string(),
  /** The organizer has premium, for the medal by their name; a visitor is not told. */
  isOrganizerPremium: z.boolean().optional(),
  /** Its organizer paid to have it sent to people; marked on the card. */
  isPromoted: z.boolean(),
  /** Topped by its organizer, so first in the rows; marked on the card too. */
  isTopped: z.boolean(),
  /** The viewer holds a seat, or asked for one; null for a visitor or neither. */
  viewerState: z.enum(["JOINED", "PENDING"]).nullable(),
})

/** `error`: this part could not be loaded; the others are fine. */
const statusSchema = z.enum(["ok", "error"])

const landingRowSchema = z.object({
  status: statusSchema,
  events: z.array(landingEventSchema),
})

const landingDaySchema = z.object({
  /** YYYY-MM-DD in Prague. */
  date: z.string(),
  /** All the day's events with a free seat; `events` are the first few. */
  eventCount: z.number(),
  events: z.array(landingEventSchema),
})

export const landingSchema = z.object({
  /** Today and the six days after it. */
  week: z.object({ status: statusSchema, days: z.array(landingDaySchema) }),
  /** "Top akce". */
  top: landingRowSchema,
  /** "Ve tvém okolí", and how it was picked: around the home, or in a city. */
  near: landingRowSchema
    .extend({
      place: z.object({
        mode: z.enum(["radius", "city"]),
        radiusKm: z.number().nullable(),
        city: z.string(),
        latitude: z.number().nullable(),
        longitude: z.number().nullable(),
      }),
    })
    .nullable(),
  /** The cities to pick from when "near" goes by city. */
  cities: z.array(z.object({ city: z.string(), eventCount: z.number() })),
})

export type LandingEvent = z.infer<typeof landingEventSchema>
export type LandingRow = z.infer<typeof landingRowSchema>
export type LandingDay = z.infer<typeof landingDaySchema>
export type Landing = z.infer<typeof landingSchema>
export type LandingNear = NonNullable<Landing["near"]>
