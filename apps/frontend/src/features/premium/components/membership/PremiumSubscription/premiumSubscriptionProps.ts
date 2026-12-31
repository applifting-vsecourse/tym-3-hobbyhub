import type { ReactNode } from "react"

import type { CancelFacts } from "@/features/premium/components/membership/PremiumSubscription/cancelFacts"

export type PremiumSubscriptionProps = {
  /** The viewer's nickname and picture: on the card and in the picture of a gold profile. */
  name: string
  image: string | null
  /** What a member used of each premium feature this month. */
  usage?: ReactNode
  /** What came of the payment the user just returned from. */
  outcome?: ReactNode
  /** What the window that cancels premium says about this very member. */
  cancelFacts?: CancelFacts
}
