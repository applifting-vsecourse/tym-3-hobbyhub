import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { errorDetailsOf, refusalOf } from "@/lib/apiError"

import { eventMessageKeys } from "@/features/event-message/api/eventMessageKeys"
import {
  eventMessageRefusalDetailsSchema,
  eventMessageViolationSchema,
  eventMessagingStateSchema,
  sentEventMessageSchema,
  type EventMessageViolation,
  type SentEventMessage,
} from "@/features/event-message/api/eventMessageSchemas"

/** The server sent nothing for a reason the form can explain, e.g. the limit. */
export class EventMessageRefusedError extends Error {
  constructor(
    readonly violations: EventMessageViolation[],
    readonly nextAllowedAt: Date | null,
  ) {
    super(violations.join(", "))
    this.name = "EventMessageRefusedError"
  }
}

/** For the event's organizers only; to anyone else the event does not exist. */
export const eventMessagingQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: eventMessageKeys.state(eventId),
    queryFn: async () =>
      eventMessagingStateSchema.parse(await api.get(`events/${eventId}/messaging`).json()),
  })

export type SendEventMessageInput = {
  eventId: string
  message: string
  /** Only these participants; everyone the organizer may write to without it. */
  recipientIds?: string[]
  /** Answers of a poll the message asks; no poll without them. */
  pollOptions?: string[]
}

/** Sends the message; the server says to how many people it went. */
export async function sendEventMessage({
  eventId,
  message,
  recipientIds,
  pollOptions,
}: SendEventMessageInput): Promise<SentEventMessage> {
  try {
    return sentEventMessageSchema.parse(
      await api
        .post(`events/${eventId}/messages`, {
          json: {
            message,
            ...(recipientIds ? { recipientIds } : {}),
            ...(pollOptions ? { pollOptions } : {}),
          },
        })
        .json(),
    )
  } catch (error) {
    const violations = refusalOf(error, eventMessageViolationSchema)
    if (violations) {
      const details = errorDetailsOf(error, eventMessageRefusalDetailsSchema)
      throw new EventMessageRefusedError(violations, details?.nextAllowedAt ?? null)
    }
    throw error
  }
}
