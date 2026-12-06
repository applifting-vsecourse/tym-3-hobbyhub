import { z } from "zod"

import { api, HTTPError } from "@/lib/api-client"
import type { ExternalGroup } from "@/lib/externalGroups"

// Why the server refuses the new number (F-05.6).
export const externalSpotsViolationSchema = z.enum([
  "EVENT_NOT_CHANGEABLE",
  "MAX_BELOW_OCCUPIED",
  // #320: the groups would hold more people than the seats.
  "EXTERNAL_GROUPS_ABOVE_OCCUPIED",
])
export type ExternalSpotsViolation = z.infer<typeof externalSpotsViolationSchema>

const refusalSchema = z.object({ violations: z.array(externalSpotsViolationSchema) })

/** The server refused the change for a reason the page can explain. */
export class ExternalSpotsRefusedError extends Error {
  constructor(readonly violations: ExternalSpotsViolation[]) {
    super(violations.join(", "))
    this.name = "ExternalSpotsRefusedError"
  }
}

/**
 * A new number of seats outside the app, who those people are (#320), or both.
 * Groups sent alone are checked against the seats the event has when they are
 * written; groups sent replace the whole composition.
 */
export type ExternalSpotsChange = {
  externalOccupiedSpots?: number
  /** Left out, the event keeps its groups, which then have to fit. */
  externalGroups?: ExternalGroup[]
}

/**
 * The seats of people outside the app. The changed event comes back, but the
 * page reads it from its own query, refreshed after the save.
 */
export async function updateExternalSpots(eventId: string, change: ExternalSpotsChange) {
  try {
    await api.patch(`events/${eventId}/external-occupied-spots`, { json: change })
  } catch (error) {
    // ky has already read the body into `error.data`.
    if (error instanceof HTTPError && error.response.status === 400) {
      const refusal = refusalSchema.safeParse(error.data)
      if (refusal.success) throw new ExternalSpotsRefusedError(refusal.data.violations)
    }
    throw error
  }
}
