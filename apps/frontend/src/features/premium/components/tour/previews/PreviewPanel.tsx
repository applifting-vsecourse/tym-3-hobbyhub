import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type PreviewPanelProps = {
  /** The heading the same piece has in the app. */
  title?: string
  /** Beside the title, e.g. "Jen pro vás". */
  aside?: ReactNode
  children: ReactNode
  className?: string
}

/** A piece of the app cut out for the page of premium. A picture: nothing in it works. */
export function PreviewPanel({ title, aside, children, className }: PreviewPanelProps) {
  return (
    <div
      className={cn(
        "flex w-full max-w-md flex-col gap-3 overflow-hidden rounded-lg bg-background p-4 text-foreground",
        className,
      )}
    >
      {title ? (
        <div className="flex items-center justify-between gap-3">
          <p className="typo-h3">{title}</p>
          {aside}
        </div>
      ) : null}
      {children}
    </div>
  )
}
