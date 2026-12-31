/** What the page knows of the member, for the window that cancels premium. */
export type CancelFacts = {
  /** The name of the gold cover their profile wears: "Koruna". */
  goldCover: string | null
  /** Promotions or toppings of this month are left to use. */
  hasUnusedAllowance: boolean
  /** An event of theirs is topped right now. */
  hasRunningTopping: boolean
}

export const NO_CANCEL_FACTS: CancelFacts = {
  goldCover: null,
  hasUnusedAllowance: false,
  hasRunningTopping: false,
}
