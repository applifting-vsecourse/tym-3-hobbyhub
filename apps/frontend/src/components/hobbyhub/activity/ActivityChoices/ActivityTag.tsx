import { CheckIcon } from "lucide-react"

import { FilterChip } from "@/components/hobbyhub/filters/FilterChip"
import { cn } from "@/lib/utils"

type ActivityTagProps = {
  readonly label: string
  readonly isChosen: boolean
  readonly onToggle: () => void
}

/** One activity to tap: a chip that gets a check once it is chosen. */
export function ActivityTag({ label, isChosen, onToggle }: ActivityTagProps) {
  return (
    <FilterChip
      pressed={isChosen}
      onPressedChange={onToggle}
      className={cn("px-4", isChosen && "typo-label")}
    >
      {label}
      {isChosen ? (
        <CheckIcon
          aria-hidden
          className="size-4 text-primary"
        />
      ) : null}
    </FilterChip>
  )
}
