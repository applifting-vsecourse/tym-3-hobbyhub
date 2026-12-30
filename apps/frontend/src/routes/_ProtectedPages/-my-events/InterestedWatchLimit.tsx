import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { WatchLimitError } from "@/features/event-interest/api/eventInterest"
import type { useToggleFreeSpotWatch } from "@/features/event-interest/hooks/useToggleFreeSpotWatch"
import { WatchLimitSheet } from "@/features/premium/components/limits/WatchLimitSheet"
import { usePremiumReturn } from "@/features/premium/hooks/usePremiumReturn"

type InterestedWatchLimitProps = {
  /** The switch of the rows; it holds the refusal and what it was for. */
  readonly toggleWatch: ReturnType<typeof useToggleFreeSpotWatch>
  /** The list has its first answer, or gave up on it. */
  readonly isListSettled: boolean
}

/**
 * What a row of "Zajímá mě" says when the person watches another event and has
 * no premium. Back from paying for it, the row they tapped is watched by itself.
 */
export function InterestedWatchLimit({ toggleWatch, isListSettled }: InterestedWatchLimitProps) {
  const { t } = useTranslation()
  const paid = usePremiumReturn("watchMore", t("premium.limits.watch.returned"))
  const paidEventId = typeof paid?.draft === "string" ? paid.draft : null
  const { error, variables, mutate, reset } = toggleWatch
  const hasStartedPaidWatch = useRef(false)
  useEffect(() => {
    // Not beside the first load of the list: its answer, read before the change
    // and come after it, would leave the row unwatched.
    if (!paidEventId || !isListSettled || hasStartedPaidWatch.current) return
    hasStartedPaidWatch.current = true
    mutate({ eventId: paidEventId, shouldWatch: true })
  }, [paidEventId, isListSettled, mutate])

  return (
    <WatchLimitSheet
      watched={error instanceof WatchLimitError ? error.watched : null}
      eventId={variables?.eventId}
      onClose={() => reset()}
      onSwap={(insteadOf) => {
        if (variables) mutate({ ...variables, insteadOf })
      }}
    />
  )
}
