import { useMutation } from "@tanstack/react-query"

import {
  updateExternalSpots,
  type ExternalSpotsChange,
} from "@/features/participation-request/api/updateExternalSpots"

/**
 * Saves the seats outside the app, and who those people are (#320). `onChange` refreshes the event the page
 * shows; the save counts as done once it has, so the counter never shows the
 * old number in between. A refused save refreshes it too: the seats changed.
 */
export function useUpdateExternalSpots(eventId: string, onChange?: () => Promise<unknown>) {
  return useMutation({
    mutationFn: async (change: ExternalSpotsChange) => {
      try {
        await updateExternalSpots(eventId, change)
      } finally {
        await onChange?.()
      }
    },
  })
}
