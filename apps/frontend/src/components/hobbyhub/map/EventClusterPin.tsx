import { cn } from "@/lib/utils"

type EventClusterPinProps = {
  /** "9 akcí": what the pin groups. */
  label: string
  className?: string
}

/** Several events close together, named in words ("9 akcí") on a neutral pill. */
export function EventClusterPin({ label, className }: EventClusterPinProps) {
  return (
    <span
      className={cn(
        "inline-flex h-9 items-center rounded-full border border-border bg-popover px-3 text-popover-foreground shadow-float",
        className,
      )}
    >
      <span className="typo-label whitespace-nowrap">{label}</span>
    </span>
  )
}
