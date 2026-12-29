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

const eventLimitSchema = z.object({
  limit: z.number(),
  events: z.array(z.object({ id: z.string(), title: z.string(), startAt: z.coerce.date() })),
})
type EventOn = z.infer<typeof eventLimitSchema>["events"][number]

/** Without premium only `limit` events may be on at once; `events` are the ones that are. */
export class EventLimitError extends Error {
  constructor(
    readonly limit: number,
    readonly events: EventOn[],
  ) {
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
      if (details) throw new EventLimitError(details.limit, details.events)
    }
    // Publishing needs a verified e-mail.
    rethrowEmailNotVerified(error)
  }
}
