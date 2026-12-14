import { api } from "@/lib/api-client"
import { isRefusedFor } from "@/lib/apiError"
import { rethrowEmailNotVerified } from "@/lib/emailNotVerified"

import { eventSchema, type CreateEventInput, type Event } from "@/features/event/api/eventSchemas"

/** Premium ran out between opening the form and publishing a private event. */
export class PremiumRequiredError extends Error {
  constructor() {
    super("PREMIUM_REQUIRED")
    this.name = "PremiumRequiredError"
  }
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  try {
    const json = await api.post("events", { json: input }).json()
    return eventSchema.parse(json)
  } catch (error) {
    if (isRefusedFor(error, "PREMIUM_REQUIRED")) throw new PremiumRequiredError()
    // Publishing needs a verified e-mail.
    rethrowEmailNotVerified(error)
  }
}
