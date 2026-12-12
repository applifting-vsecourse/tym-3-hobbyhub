import { useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import type { ActivityComboboxOption } from "@/components/hobbyhub/activity/ActivityCombobox"
import {
  FiltersFields,
  useActivityChoices,
} from "@/components/hobbyhub/filters/FiltersSheet/FiltersFields"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"
import {
  EMPTY_FILTERS,
  filterDraftErrors,
  type EventFilters,
  type FilterActivitiesState,
  type FiltersSheetField,
} from "@/lib/eventFilters"

type FiltersSheetProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  value: EventFilters
  onApply: (filters: EventFilters) => void
  /** Activities offered in the combobox; a few sample ones by default. */
  activityOptions?: ActivityComboboxOption[]
  /** Loading and error of the activities request, so the panel can say why there is no combobox. */
  activitiesState?: FilterActivitiesState
  /** Which filters the panel shows. A page offers only the ones it applies. */
  fields?: FiltersSheetField[]
  /** How the page sorts its results; the event list's soonest-first by default. */
  sortNote?: string
  /** How many events the current draft would show, for the button label. */
  countResults?: (filters: EventFilters) => number
  trigger?: ReactNode
}

/**
 * Filtry — the bottom panel opened from the search field. Changes are a draft
 * until "Zobrazit…", so closing the panel never filters by accident.
 */
export function FiltersSheet({
  isOpen,
  onOpenChange,
  value,
  onApply,
  activityOptions,
  activitiesState,
  fields = ["activity", "when", "location"],
  sortNote,
  countResults,
  trigger,
}: FiltersSheetProps) {
  const { t } = useTranslation()
  const options = useActivityChoices(activityOptions)
  const [draft, setDraft] = useState(value)

  // Every opening starts from the filters that are actually applied, whether
  // the panel was opened by its trigger or by the parent.
  const [isPreviouslyOpen, setIsPreviouslyOpen] = useState(isOpen)
  if (isOpen !== isPreviouslyOpen) {
    setIsPreviouslyOpen(isOpen)
    if (isOpen) setDraft(value)
  }

  const resultLabel = countResults
    ? t("hobbyhub.filters.results", { count: countResults(draft) })
    : t("hobbyhub.filters.showResults")

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      trigger={trigger}
      title={t("hobbyhub.filters.title")}
      // The panel has fields to type in; a pinned button would cover the focused one above the keyboard.
      isFooterScrolling
      headerAction={
        <Button
          variant="ghost"
          size="sm"
          className="h-11 md:h-9"
          onClick={() => setDraft(EMPTY_FILTERS)}
        >
          {t("hobbyhub.filters.clear")}
        </Button>
      }
      footer={
        <Button
          className="w-full"
          onClick={() => {
            if (filterDraftErrors(draft).hasErrors) return
            onApply(draft)
            onOpenChange(false)
          }}
        >
          {resultLabel}
        </Button>
      }
    >
      <FiltersFields
        draft={draft}
        onDraftChange={setDraft}
        fields={fields}
        options={options}
        activitiesState={activitiesState}
        sortNote={sortNote}
      />
    </ResponsiveSheet>
  )
}
