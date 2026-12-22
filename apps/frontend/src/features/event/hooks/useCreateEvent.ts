import { useMutation, useQueryClient } from "@tanstack/react-query"

import { landingKeys } from "@/lib/landing-keys"
import { myEventsKeys } from "@/lib/my-events-keys"

import { createEvent } from "@/features/event/api/createEvent"

export function useCreateEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createEvent,
    // A new event shows under "Pořádám".
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: myEventsKeys.all() }),
        // A new event may belong on the landing page.
        queryClient.invalidateQueries({ queryKey: landingKeys.all() }),
      ]),
  })
}
