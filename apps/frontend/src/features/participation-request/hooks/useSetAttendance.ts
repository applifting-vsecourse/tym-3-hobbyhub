import { useMutation, useQueryClient } from "@tanstack/react-query"

import { participationRequestKeys } from "@/features/participation-request/api/participationRequestKeys"
import { setAttendance } from "@/features/participation-request/api/setAttendance"

export function useSetAttendance(eventId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: setAttendance,
    // Returned, so the choice stays pending until the list shows it.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: participationRequestKeys.participantsAll(eventId),
      }),
  })
}
