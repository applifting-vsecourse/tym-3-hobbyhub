import { cn } from "@/lib/utils"

type GroupClusterPinProps = {
  /** How many groups the pin gathers. */
  count: number
  className?: string
}

/** Several groups in one place: the count on a round pill. Wrap it in a button that zooms in. */
export function GroupClusterPin({ count, className }: GroupClusterPinProps) {
  return (
    <span
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full border-2 border-primary bg-card typo-label text-primary drop-shadow-float",
        className,
      )}
    >
      {count}
    </span>
  )
}
