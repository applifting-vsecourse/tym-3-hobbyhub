import { useTranslation } from "react-i18next"

import type {
  EventFilters,
  FiltersSheetField,
  RANGE_LIMITS,
} from "@/components/hobbyhub/FiltersSheet"
import { RANGE_FIELDS } from "@/components/hobbyhub/FiltersSheet/filterChoices"
import { RangeField } from "@/components/hobbyhub/FiltersSheet/RangeField"

type RangeFiltersProps = {
  readonly draft: EventFilters
  readonly fields: FiltersSheetField[]
  /** What the server takes of each range. */
  readonly limits: typeof RANGE_LIMITS
  readonly onChange: (patch: Partial<EventFilters>) => void
}

/** The price, the duration and the capacity, each the page offers. */
export function RangeFilters({ draft, fields, limits, onChange }: RangeFiltersProps) {
  const { t } = useTranslation()

  return RANGE_FIELDS.filter(({ kind }) => fields.includes(kind)).map((range) => (
    <RangeField
      key={range.kind}
      kind={range.kind}
      limit={limits[range.kind]}
      label={t(`hobbyhub.filters.${range.kind}`)}
      from={draft[range.from]}
      to={draft[range.to]}
      step={range.step}
      onChange={({ from, to }) => onChange({ [range.from]: from, [range.to]: to })}
    />
  ))
}
