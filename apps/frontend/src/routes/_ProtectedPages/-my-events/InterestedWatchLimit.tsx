import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { WatchLimitError } from "@/features/event-interest/api/eventInterest"
import type { useToggleFreeSpotWatch } from "@/features/event-interest/hooks/useToggleFreeSpotWatch"
import { WatchLimitSheet } from "@/features/premium/components/limits/WatchLimitSheet"
import { usePremiumReturn } from "@/features/premium/hooks/usePremiumReturn"

type InterestedWatchLimitProps = {
  /** The switch of the rows; it holds the refusal and what it was for. */
  readonly toggleWatch: ReturnType<typeof useToggleFreeSpotWatch>
}

/**
 * What a row of "Zajímá mě" says when the person watches another event and has
 * no premium. Back from paying for it, the row they tapped is watched by itself.
 */
export function InterestedWatchLimit({ toggleWatch }: InterestedWatchLimitProps) {
  const { t } = useTranslation()
  const paid = usePremiumReturn("watchMore", t("premium.limits.watch.returned"))
  const paidEventId = typeof paid?.draft === "string" ? paid.draft : null
  const { error, variables, mutate, reset } = toggleWatch
  const hasStartedPaidWatch = useRef(false)
  useEffect(() => {
    if (!paidEventId || hasStartedPaidWatch.current) return
    hasStartedPaidWatch.current = true
    mutate({ eventId: paidEventId, shouldWatch: true })
  }, [paidEventId, mutate])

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
