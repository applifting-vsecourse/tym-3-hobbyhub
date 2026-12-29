import { useTranslation } from "react-i18next"

import { WatchLimitError } from "@/features/event-interest/api/eventInterest"
import type { useToggleFreeSpotWatch } from "@/features/event-interest/hooks/useToggleFreeSpotWatch"
import { WatchLimitSheet } from "@/features/premium/components/limits/WatchLimitSheet"
import { usePremiumReturn } from "@/features/premium/hooks/usePremiumReturn"

type InterestedWatchLimitProps = {
  /** The switch of the rows; it holds the refusal and what it was for. */
  readonly toggleWatch: ReturnType<typeof useToggleFreeSpotWatch>
}

/** What a row of "Zajímá mě" says when the person watches another event and has no premium. */
export function InterestedWatchLimit({ toggleWatch }: InterestedWatchLimitProps) {
  const { t } = useTranslation()
  usePremiumReturn("watch", t("premium.offers.watch.returned"))
  const { error, variables } = toggleWatch

  return (
    <WatchLimitSheet
      watched={error instanceof WatchLimitError ? error.watched : null}
      onClose={() => toggleWatch.reset()}
      onSwap={(insteadOf) => {
        if (variables) toggleWatch.mutate({ ...variables, insteadOf })
      }}
    />
  )
}
