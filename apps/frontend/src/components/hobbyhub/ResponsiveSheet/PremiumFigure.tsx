/** Usually a short fact; a member's name may be one long word. */
export function PremiumFigure({ children }: { children?: string }) {
  return children ? <p className="max-w-full typo-display break-words">{children}</p> : null
}
