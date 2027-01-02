import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// The page's own buttons would sink into the signal surface.
const TONES = {
  primary: "bg-signal-accent text-signal-accent-foreground hover:bg-signal-accent/90",
  outline:
    "border border-signal-soft/50 bg-transparent text-signal-foreground hover:bg-signal-foreground/10",
  ghost: "bg-transparent text-signal-foreground hover:bg-signal-foreground/10",
} as const

type NextEventButtonProps = Omit<ComponentProps<typeof Button>, "variant" | "size"> & {
  tone?: keyof typeof TONES
}

/** A button on `NextEventCard`: the kit's, in the colours of the signal surface. */
export function NextEventButton({ tone = "outline", className, ...props }: NextEventButtonProps) {
  return (
    <Button
      {...props}
      className={cn(TONES[tone], className)}
    />
  )
}
