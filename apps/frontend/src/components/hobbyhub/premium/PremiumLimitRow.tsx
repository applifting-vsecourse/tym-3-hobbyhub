import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

type PremiumLimitRowProps = {
  icon: LucideIcon
  title: string
  detail: string
  /** The one that waits for premium: a dashed gold frame in place of a line. */
  isWaiting?: boolean
}

/**
 * One line of a list in the window of a limit without premium: what the person
 * has already, or, in gold, what they are adding.
 */
export function PremiumLimitRow({ icon: Icon, title, detail, isWaiting }: PremiumLimitRowProps) {
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-md px-3.5 py-2.5",
        isWaiting ? "border-2 border-dashed border-premium" : "border border-border",
      )}
    >
      <Icon
        aria-hidden
        className={cn("size-5 shrink-0", isWaiting ? "text-premium" : "text-primary")}
      />
      <div className="min-w-0">
        <p className="typo-title break-words text-foreground">{title}</p>
        <p className="typo-small text-muted-foreground">{detail}</p>
      </div>
    </li>
  )
}
