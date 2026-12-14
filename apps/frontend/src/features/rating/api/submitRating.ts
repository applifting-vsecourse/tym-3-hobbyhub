import { api } from "@/lib/api-client"
import { refusalOf } from "@/lib/apiError"

import {
  ratingSchema,
  ratingViolationSchema,
  type Rating,
  type RatingInput,
  type RatingViolation,
} from "@/features/rating/api/ratingSchemas"

/** The server refused the rating for a reason the page can explain. */
export class RatingRefusedError extends Error {
  constructor(readonly violations: RatingViolation[]) {
    super(violations.join(", "))
    this.name = "RatingRefusedError"
  }
}

async function submit(path: string, { stars, comment }: RatingInput): Promise<Rating> {
  try {
    return ratingSchema.parse(await api.post(path, { json: { stars, comment } }).json())
  } catch (error) {
    const violations = refusalOf(error, ratingViolationSchema)
    if (violations) throw new RatingRefusedError(violations)
    throw error
  }
}

/** A participant rates the main organizer (#234). Final once sent. */
export function rateOrganizer(eventId: string, input: RatingInput) {
  return submit(`events/${eventId}/ratings/organizer`, input)
}

/** The main organizer rates one participant (#235). Final once sent. */
export function rateParticipant(eventId: string, participantId: string, input: RatingInput) {
  return submit(`events/${eventId}/ratings/participants/${participantId}`, input)
}
