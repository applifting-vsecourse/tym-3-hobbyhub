import { useMutation, useQueryClient } from "@tanstack/react-query"

import { moveSubstitute } from "@/features/participation-request/api/moveSubstitute"
import { participationRequestKeys } from "@/features/participation-request/api/participationRequestKeys"

/** Another organizer may have moved the line meanwhile: the list is read again either way. */
export function useMoveSubstitute(eventId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: moveSubstitute,
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: participationRequestKeys.participantsAll(eventId),
      }),
  })
}
