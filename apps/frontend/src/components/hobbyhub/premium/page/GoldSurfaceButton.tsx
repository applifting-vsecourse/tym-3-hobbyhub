import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Tlačítko na zlaté — the one filled button on the solid gold of `PremiumHero`:
 * its two colours turned around. The violet primary would fight the gold, and
 * in the dark theme it would hardly stand out from it.
 */
export function GoldSurfaceButton({
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "variant">) {
  return (
    <Button
      className={cn(
        "bg-premium-surface-foreground text-premium-surface hover:bg-premium-surface-foreground/90 focus-visible:ring-premium-surface-foreground/50",
        className,
      )}
      {...props}
    />
  )
}
