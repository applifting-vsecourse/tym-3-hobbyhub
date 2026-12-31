import type { ReactNode } from "react"

export type PremiumSubscriptionProps = {
  /** The viewer's nickname and picture: on the card and in the picture of a gold profile. */
  name: string
  image: string | null
  /** What a member used of each premium feature this month. */
  usage?: ReactNode
  /** What came of the payment the user just returned from. */
  outcome?: ReactNode
}
