import { useId } from "react"
import { useTranslation } from "react-i18next"

import { FilterChip } from "@/components/hobbyhub/FilterChip"
import {
  thisWeekendRange,
  thisWeekRange,
  type DateRange,
} from "@/components/hobbyhub/filterDateRanges"
import { datePresets, isSameRange } from "@/components/hobbyhub/FiltersSheet/filterChoices"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type DateFilterProps = {
  readonly value: DateRange
  /** Gets only the ends that changed. */
  readonly onChange: (range: Partial<DateRange>) => void
  /** The start is past the end; said under the fields. */
  readonly isReversed: boolean
}

/** "Tento týden", "Víkend", or any range of days. */
export function DateFilter({ value, onChange, isReversed }: DateFilterProps) {
  const { t } = useTranslation()
  const dateFromId = useId()
  const dateToId = useId()
  const presets = datePresets(thisWeekRange(), thisWeekendRange())

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {presets.map(({ key, range }) => (
          <FilterChip
            key={key}
            pressed={isSameRange(value, range)}
            onPressedChange={(isPressed) =>
              onChange(isPressed ? range : { dateFrom: "", dateTo: "" })
            }
          >
            {t(`hobbyhub.filters.${key}`)}
          </FilterChip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor={dateFromId}>{t("hobbyhub.filters.dateFrom")}</Label>
          <Input
            id={dateFromId}
            type="date"
            value={value.dateFrom}
            onChange={(event) => onChange({ dateFrom: event.target.value })}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor={dateToId}>{t("hobbyhub.filters.dateTo")}</Label>
          <Input
            id={dateToId}
            type="date"
            value={value.dateTo}
            onChange={(event) => onChange({ dateTo: event.target.value })}
          />
        </div>
      </div>
      {isReversed ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("hobbyhub.filters.dateRangeReversed")}
        </p>
      ) : null}
    </div>
  )
}
