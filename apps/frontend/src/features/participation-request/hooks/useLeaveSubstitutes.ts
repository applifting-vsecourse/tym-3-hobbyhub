import { useMutation, useQueryClient } from "@tanstack/react-query"

import { landingKeys } from "@/lib/landing-keys"
import { myEventsKeys } from "@/lib/my-events-keys"

import { leaveSubstitutes } from "@/features/participation-request/api/leaveSubstitutes"
import { participationRequestKeys } from "@/features/participation-request/api/participationRequestKeys"

/** `onChange` refreshes what the page shows around the place: the event and its count of substitutes. */
export function useLeaveSubstitutes(onChange?: () => Promise<unknown>) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: leaveSubstitutes,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: participationRequestKeys.all() }),
        queryClient.invalidateQueries({ queryKey: myEventsKeys.all() }),
        queryClient.invalidateQueries({ queryKey: landingKeys.all() }),
        onChange?.(),
      ]),
  })
}
