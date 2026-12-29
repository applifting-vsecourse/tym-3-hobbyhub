import { useMutation, useQueryClient } from "@tanstack/react-query"

import { participationRequestKeys } from "@/features/participation-request/api/participationRequestKeys"
import {
  updateExternalSpots,
  type ExternalSpotsChange,
} from "@/features/participation-request/api/updateExternalSpots"

/**
 * Saves the seats outside the app, and who those people are. `onChange` refreshes the event the page
 * shows; the save counts as done once it has, so the counter never shows the
 * old number in between. A refused save refreshes it too: the seats changed.
 * So do the lists of people: fewer seats outside the app move substitutes up.
 */
export function useUpdateExternalSpots(eventId: string, onChange?: () => Promise<unknown>) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (change: ExternalSpotsChange) => {
      try {
        await updateExternalSpots(eventId, change)
      } finally {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: participationRequestKeys.participantsAll(eventId),
          }),
          onChange?.(),
        ])
      }
    },
  })
}
