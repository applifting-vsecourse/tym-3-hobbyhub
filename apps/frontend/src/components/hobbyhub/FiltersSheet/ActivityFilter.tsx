import { useId } from "react"
import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  ActivityCombobox,
  type ActivityComboboxOption,
} from "@/components/hobbyhub/ActivityCombobox"
import { FilterChip } from "@/components/hobbyhub/FilterChip"
import type { FilterActivitiesState } from "@/components/hobbyhub/FiltersSheet"
import { activityLabelOf } from "@/components/hobbyhub/FiltersSheet/filterChoices"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

type ActivityFilterProps = {
  readonly options: ActivityComboboxOption[]
  readonly activitiesState?: FilterActivitiesState
  /** Ids of the chosen activities. */
  readonly value: string[]
  readonly onValueChange: (activities: string[]) => void
  readonly onRemove: (id: string) => void
}

/** The activities to filter by, or why they cannot be offered, and the chosen ones as tags. */
export function ActivityFilter({
  options,
  activitiesState,
  value,
  onValueChange,
  onRemove,
}: ActivityFilterProps) {
  const { t } = useTranslation()
  const activityId = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={activityId}>{t("hobbyhub.filters.activity")}</Label>
      {activitiesState?.isLoading ? (
        <p
          role="status"
          className="typo-small text-muted-foreground"
        >
          {t("hobbyhub.filters.activitiesLoading")}
        </p>
      ) : activitiesState?.error && options.length === 0 ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("hobbyhub.filters.activitiesError")}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={activitiesState.onRetry}
            >
              {t("hobbyhub.filters.activitiesRetry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : options.length === 0 ? (
        <p className="typo-small text-muted-foreground">{t("hobbyhub.filters.activitiesEmpty")}</p>
      ) : (
        <ActivityCombobox
          id={activityId}
          isMultiple
          options={options}
          value={value}
          onValueChange={onValueChange}
          placeholder={t("hobbyhub.filters.activityPlaceholder")}
        />
      )}
      {/* The chosen ones as tags, each removed by one tap before the results are shown. */}
      {value.length > 0 ? (
        <div
          role="group"
          aria-label={t("hobbyhub.filters.chosenActivities")}
          className="flex flex-wrap gap-2 pt-1.5"
        >
          {value.map((id) => (
            <FilterChip
              key={id}
              pressed
              onPressedChange={() => onRemove(id)}
            >
              {activityLabelOf(options, id) ?? t("hobbyhub.activityCombobox.unknown")}
              <X
                aria-hidden
                className="size-4 text-muted-foreground"
              />
            </FilterChip>
          ))}
        </div>
      ) : null}
    </div>
  )
}
