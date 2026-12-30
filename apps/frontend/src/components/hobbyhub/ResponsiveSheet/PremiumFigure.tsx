/** Usually a short fact; a member's name may be one long word. */
export function PremiumFigure({
  children,
  isInTitle = false,
}: {
  children?: string
  /** The title says it to screen readers already. */
  isInTitle?: boolean
}) {
  return children ? (
    <p
      aria-hidden={isInTitle || undefined}
      className="max-w-full typo-display break-words"
    >
      {children}
    </p>
  ) : null
}
