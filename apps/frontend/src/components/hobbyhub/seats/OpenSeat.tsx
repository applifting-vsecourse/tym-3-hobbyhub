import PlusIcon from "@/assets/ui-icons/plus.svg?react"
import { cn } from "@/lib/utils"

/**
 * An open seat on a landing card: dashed with a plus while the event still
 * needs it, a plain ring once it is only free. Decorative: the parent states
 * the numbers in text.
 */
export function OpenSeat({ isMissing }: { isMissing: boolean }) {
  return (
    <span
      aria-hidden
      data-slot="open-seat"
      data-state={isMissing ? "missing" : "free"}
      className={cn(
        "flex size-5.5 shrink-0 items-center justify-center rounded-full border-[1.5px]",
        isMissing ? "border-dashed border-muted-foreground text-muted-foreground" : "border-input",
      )}
    >
      {isMissing ? <PlusIcon className="size-[45%]" /> : null}
    </span>
  )
}
