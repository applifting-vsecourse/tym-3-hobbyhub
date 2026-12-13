import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type ExampleProps = {
  label: string
  children: ReactNode
  className?: string
}

/** A labelled group of examples inside a section. */
export function Example({ label, children, className }: ExampleProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="typo-label text-muted-foreground">{label}</p>
      <div className={cn("flex flex-wrap items-start gap-4", className)}>{children}</div>
    </div>
  )
}
