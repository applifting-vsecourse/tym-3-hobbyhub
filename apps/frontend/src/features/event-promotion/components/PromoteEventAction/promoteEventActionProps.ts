export type PromoteEventActionProps = {
  event: { id: string; title: string; startAt: Date; isPromoted: boolean }
  userId: string
  /** What the button sits on: the page, or the dark roster surface. */
  surface?: "light" | "dark"
  /** The event now says it is promoted; the page refreshes it. */
  onPromoted?: () => void
  /** Injectable so "soon" is stable in tests. */
  now?: Date
  /** Open at once, for someone who just paid for premium to promote. */
  isInitiallyOpen?: boolean
}
