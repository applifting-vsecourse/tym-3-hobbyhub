import type { ReactNode } from "react"

import type { CancelFacts } from "@/features/premium/components/membership/PremiumSubscription/cancelFacts"

export type PremiumSubscriptionProps = {
  name: string
  usage?: ReactNode
  cancelFacts?: CancelFacts
}
