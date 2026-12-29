import { z } from "zod"

/** A calendar day where the event is (YYYY-MM-DD). */
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** How much interest an event drew. Numbers only, never who. */
export const eventStatisticsSchema = z.object({
  /** Opens of the detail by people who do not organize the event. */
  views: z.number(),
  /** The first day with an open; null while there is none. */
  viewsSince: daySchema.nullable(),
  /** The last days, a quiet one with 0. */
  days: z.array(z.object({ day: daySchema, views: z.number() })),
  /** People who asked to join. */
  requested: z.number(),
  /** People who got a seat, also those who gave it back. */
  approved: z.number(),
  cancelled: z.number(),
})

export type EventStatistics = z.infer<typeof eventStatisticsSchema>
