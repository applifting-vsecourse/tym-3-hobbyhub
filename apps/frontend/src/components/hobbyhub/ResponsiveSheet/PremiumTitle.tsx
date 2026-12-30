type PremiumTitleProps = {
  children: string
  premium?: { figure?: string; isFigureInTitle?: boolean }
}

/** The title in the gold header; screen readers get the figure with it when the two make one sentence. */
export function PremiumTitle({ children, premium }: PremiumTitleProps) {
  return premium?.isFigureInTitle ? (
    <>
      {children} <span className="sr-only">{premium.figure}</span>
    </>
  ) : (
    children
  )
}
