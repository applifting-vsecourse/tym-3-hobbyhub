import type { TFunction } from "i18next"

import { premiumToast } from "@/components/hobbyhub/premium/reminders/premiumToast"

const MINUTE_MS = 60_000

/**
 * Whether a head start runs, or may run and is not known yet: nothing else
 * speaks of premium then. Where nobody asks for it (a private event, a visitor)
 * there is none.
 */
export const mayHeadStartRun = ({
  isEnabled,
  data,
}: {
  isEnabled: boolean
  data?: { headStartUntil: Date | null }
}) => (data ? data.headStartUntil !== null : isEnabled)

/**
 * The member has just taken a seat the others had not heard of yet: says how
 * much sooner they were. Nothing to say once the head start is over, or without one.
 */
export function announceHeadStartSeat(
  t: TFunction,
  headStartUntil: Date | null | undefined,
  now = new Date(),
) {
  const left = headStartUntil ? headStartUntil.getTime() - now.getTime() : 0
  if (left <= 0) return
  premiumToast({
    title: t("interest.headStart.won.title"),
    text: t("interest.headStart.won.text", { count: Math.ceil(left / MINUTE_MS) }),
  })
}
