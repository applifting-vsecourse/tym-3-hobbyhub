import type { ReactNode } from "react"

import { FilterChip } from "@/components/hobbyhub/filters/FilterChip"

export type ToggleChip = {
  readonly key: string
  readonly label: ReactNode
  readonly isPressed: boolean
  readonly onPressedChange: (isPressed: boolean) => void
}

/** A row of filters that are each on or off ("Volná místa", "Last minute"…). */
export function ToggleChips({ chips }: { readonly chips: ToggleChip[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <FilterChip
          key={chip.key}
          pressed={chip.isPressed}
          onPressedChange={chip.onPressedChange}
        >
          {chip.label}
        </FilterChip>
      ))}
    </div>
  )
}
