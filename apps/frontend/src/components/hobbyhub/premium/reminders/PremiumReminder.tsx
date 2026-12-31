import type { ReactNode } from "react"
import { Crown } from "lucide-react"

/**
 * Připomenutí premia — one quiet sentence by a list: what the member has thanks
 * to premium, and what it would be without it. Always true of this very person.
 */
export function PremiumReminder({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 typo-small text-muted-foreground">
      <Crown
        aria-hidden
        className="mt-px size-4 shrink-0 text-premium"
      />
      {children}
    </p>
  )
}
