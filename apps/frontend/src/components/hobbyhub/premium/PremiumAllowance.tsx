import { Crown } from "lucide-react"

import { cn } from "@/lib/utils"

type PremiumAllowanceProps = {
  remaining: number
  limit: number
  /** The same in words, with until when; the crowns are only its picture. */
  label: string
}

/** How many uses of a premium feature are left in the paid month: a crown for each. */
export function PremiumAllowance({ remaining, limit, label }: PremiumAllowanceProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="typo-body text-muted-foreground">{label}</p>
      <span
        aria-hidden
        className="flex shrink-0 gap-1.5"
      >
        {Array.from({ length: limit }, (_, index) => (
          <Crown
            key={index}
            className={cn(
              "size-5",
              index < remaining ? "fill-current text-premium" : "text-muted-foreground/50",
            )}
          />
        ))}
      </span>
    </div>
  )
}
