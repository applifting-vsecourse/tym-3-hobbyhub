import { useState } from "react"
import { useTranslation } from "react-i18next"

import { FiltersPanel } from "@/components/hobbyhub/FiltersPanel"
import { EMPTY_FILTERS, type EventFilters } from "@/components/hobbyhub/FiltersSheet"

import { describeFilters } from "@/features/design-system/components/describeFilters"

/** The same filters open beside the results on a large screen, folded into a strip on demand. */
export function FiltersPanelDemo() {
  const { t } = useTranslation()
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS)
  const [isExpanded, setIsExpanded] = useState(true)

  return (
    <div className="flex w-full flex-col gap-2">
      <FiltersPanel
        value={filters}
        onApply={setFilters}
        isExpanded={isExpanded}
        onExpandedChange={setIsExpanded}
        activeCount={filters.activities.length + (filters.location ? 1 : 0)}
      />
      <p className="typo-small text-muted-foreground">
        Použité filtry: {describeFilters(filters, t)}
      </p>
    </div>
  )
}
