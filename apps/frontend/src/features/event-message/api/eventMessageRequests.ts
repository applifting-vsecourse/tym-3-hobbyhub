import { queryOptions } from "@tanstack/react-query"

import { api, HTTPError } from "@/lib/api-client"

import { eventMessageKeys } from "@/features/event-message/api/eventMessageKeys"
import {
  eventMessageRefusalSchema,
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

/** #329: for the event's organizers only; to anyone else the event does not exist. */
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
}

/** Sends the message; the server says to how many people it went. */
export async function sendEventMessage({
  eventId,
  message,
  recipientIds,
}: SendEventMessageInput): Promise<SentEventMessage> {
  try {
    return sentEventMessageSchema.parse(
      await api
        .post(`events/${eventId}/messages`, {
          json: recipientIds ? { message, recipientIds } : { message },
        })
        .json(),
    )
  } catch (error) {
    // ky has already read the body into `error.data`.
    if (error instanceof HTTPError && error.response.status === 400) {
      const refusal = eventMessageRefusalSchema.safeParse(error.data)
      if (refusal.success) {
        throw new EventMessageRefusedError(
          refusal.data.violations,
          refusal.data.nextAllowedAt ?? null,
        )
      }
    }
    throw error
  }
}
