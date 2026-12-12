import { useState } from "react"
import { useTranslation } from "react-i18next"

import { SearchField } from "@/components/hobbyhub/fields/SearchField"
import { FiltersSheet } from "@/components/hobbyhub/filters/FiltersSheet"
import { EMPTY_FILTERS, type EventFilters } from "@/lib/eventFilters"

import { describeFilters } from "@/features/design-system/lib/describeFilters"

// Made-up counts so the button label reacts to the draft, as it will with real data.
function sampleCount(filters: EventFilters) {
  const byActivity = filters.activities.length > 0 ? filters.activities.length * 6 : 24
  return filters.dateFrom || filters.dateTo ? Math.ceil(byActivity / 2) : byActivity
}

/** Search field whose filter button opens the filters panel. */
export function SearchWithFilters() {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS)

  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <SearchField
        placeholder="Florbal, Praha 8"
        onOpenFilters={() => setIsOpen(true)}
      />
      <p className="typo-small text-muted-foreground">
        Použité filtry: {describeFilters(filters, t)}
      </p>
      <FiltersSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        value={filters}
        onApply={setFilters}
        countResults={sampleCount}
      />
    </div>
  )
}
