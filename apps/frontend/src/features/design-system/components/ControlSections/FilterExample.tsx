import { useState } from "react"

import { FilterChip } from "@/components/hobbyhub/filters/FilterChip"

const FILTERS = ["Chybí lidé", "Vítáni nováčci", "Tento týden"]

export function FilterExample() {
  const [active, setActive] = useState<string[]>(["Chybí lidé"])

  return (
    <div className="flex flex-wrap gap-2">
      {FILTERS.map((filter) => (
        <FilterChip
          key={filter}
          pressed={active.includes(filter)}
          onPressedChange={(isPressed) =>
            setActive((current) =>
              isPressed ? [...current, filter] : current.filter((item) => item !== filter),
            )
          }
        >
          {filter}
        </FilterChip>
      ))}
    </div>
  )
}
