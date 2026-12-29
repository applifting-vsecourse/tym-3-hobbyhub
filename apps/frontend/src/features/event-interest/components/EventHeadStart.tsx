import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { HeadStartBand } from "@/components/hobbyhub/premium/HeadStartBand"
import { useNow } from "@/hooks/useNow"

const MINUTE_MS = 60_000
// Often enough for the minutes to be right and the band to go in time.
const REFRESH_MS = 5_000

type EventHeadStartProps = {
  /** When the others hear about the seat. */
  readonly until: Date
  /** The button that takes the seat, the same as in the seat panel. */
  readonly joinAction: ReactNode
}

/**
 * A seat freed up on an event the person watches, and with premium they know
 * first: how many minutes are left before the others hear. It goes by itself
 * once they do; the seat then waits in the seat panel as for anyone.
 */
export function EventHeadStart({ until, joinAction }: EventHeadStartProps) {
  const { t } = useTranslation()
  const left = until.getTime() - useNow(REFRESH_MS).getTime()
  if (left <= 0) return null

  return (
    <HeadStartBand
      title={t("interest.headStart.title")}
      figure={t("interest.headStart.minutes", { count: Math.ceil(left / MINUTE_MS) })}
      text={t("interest.headStart.text")}
      action={joinAction}
    />
  )
}
