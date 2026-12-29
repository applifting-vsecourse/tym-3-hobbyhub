import { z } from "zod"

import { api } from "@/lib/api-client"
import { errorDetailsOf, isRefusedFor } from "@/lib/apiError"
import { rethrowEmailNotVerified } from "@/lib/emailNotVerified"

import { eventSchema, type CreateEventInput, type Event } from "@/features/event/api/eventSchemas"

/** Premium ran out between opening the form and publishing a private event. */
export class PremiumRequiredError extends Error {
  constructor() {
    super("PREMIUM_REQUIRED")
    this.name = "PremiumRequiredError"
  }
}

const eventLimitSchema = z.object({ limit: z.number() })

/** Without premium only so many events may be on at once; `limit` of them already are. */
export class EventLimitError extends Error {
  constructor(readonly limit: number) {
    super("EVENT_LIMIT_REACHED")
    this.name = "EventLimitError"
  }
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  try {
    const json = await api.post("events", { json: input }).json()
    return eventSchema.parse(json)
  } catch (error) {
    if (isRefusedFor(error, "PREMIUM_REQUIRED")) throw new PremiumRequiredError()
    if (isRefusedFor(error, "EVENT_LIMIT_REACHED")) {
      const details = errorDetailsOf(error, eventLimitSchema)
      if (details) throw new EventLimitError(details.limit)
    }
    // Publishing needs a verified e-mail.
    rethrowEmailNotVerified(error)
  }
}
