import type { ComponentPropsWithRef } from "react"

import { toggleVariants } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"

type PageTabAnchorProps = ComponentPropsWithRef<"a"> & {
  /** The tab on screen. The page says which, not the router: it also reads the search. */
  isActive: boolean
}

// The router marks a link active by its own partial match of the search, which
// calls every tab without a param "current" — so the page decides, last.
export function PageTabAnchor({ isActive, className, children, ...props }: PageTabAnchorProps) {
  return (
    <a
      {...props}
      aria-current={isActive ? "page" : undefined}
      data-state={isActive ? "on" : "off"}
      className={cn(toggleVariants({ variant: "chip" }), "h-11 px-3 md:h-9", className)}
    >
      {children}
    </a>
  )
}
