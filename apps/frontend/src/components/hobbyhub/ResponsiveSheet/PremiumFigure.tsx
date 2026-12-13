export function PremiumFigure({ children }: { children?: string }) {
  return children ? <p className="typo-display">{children}</p> : null
}
