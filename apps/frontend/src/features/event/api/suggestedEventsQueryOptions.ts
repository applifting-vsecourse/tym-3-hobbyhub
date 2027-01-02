import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { eventKeys } from "@/features/event/api/eventKeys"
import { eventListItemSchema } from "@/features/event/api/eventSchemas"

export const suggestedEventsSchema = z.object({
  /**
   * The events are of the activities I picked. False when I picked none, or
   * when none of mine has a free seat and others stand in.
   */
  isOwnActivities: z.boolean(),
  /** At most three, in the order they start. */
  events: z.array(eventListItemSchema),
})

export type SuggestedEvents = z.infer<typeof suggestedEventsSchema>

/** What the onboarding ends with; it follows the answers of who is signed in. */
export const suggestedEventsQueryOptions = (viewerId: string) =>
  queryOptions({
    queryKey: eventKeys.suggestedFor(viewerId),
    queryFn: async () => suggestedEventsSchema.parse(await api.get("event-suggestions").json()),
  })
