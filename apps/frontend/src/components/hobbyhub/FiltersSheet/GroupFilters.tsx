import { useTranslation } from "react-i18next"

import type { EventFilters, FiltersSheetField } from "@/components/hobbyhub/FiltersSheet"
import { ChipChoiceFilter } from "@/components/hobbyhub/FiltersSheet/ChipChoiceFilter"
import {
  APPROVAL_CHOICES,
  groupSortChoices,
} from "@/components/hobbyhub/FiltersSheet/filterChoices"
import { ToggleChips } from "@/components/hobbyhub/FiltersSheet/ToggleChips"

type GroupFiltersProps = {
  readonly draft: EventFilters
  readonly fields: FiltersSheetField[]
  readonly onChange: (patch: Partial<EventFilters>) => void
}

/** Only for groups (ADR-0028): how they take people in, an event ahead, the order. */
export function GroupFilters({ draft, fields, onChange }: GroupFiltersProps) {
  const { t } = useTranslation()

  return (
    <>
      {fields.includes("approval") ? (
        <ChipChoiceFilter
          legend={t("hobbyhub.filters.approval")}
          options={APPROVAL_CHOICES}
          value={draft.approvalMode}
          optionLabel={(mode) =>
            mode ? t(`groups.approval.${mode}`) : t("hobbyhub.filters.approvalAll")
          }
          onValueChange={(approvalMode) => onChange({ approvalMode })}
        />
      ) : null}
      {fields.includes("upcomingEvent") ? (
        <ToggleChips
          chips={[
            {
              key: "upcomingEvent",
              label: t("hobbyhub.filters.upcomingEvent"),
              isPressed: draft.hasUpcomingEvent,
              onPressedChange: (isPressed) => onChange({ hasUpcomingEvent: isPressed }),
            },
          ]}
        />
      ) : null}
      {fields.includes("groupSort") ? (
        <ChipChoiceFilter
          legend={t("hobbyhub.filters.sort")}
          options={groupSortChoices(draft.place !== null)}
          value={draft.groupSort}
          optionLabel={(sort) => t(`hobbyhub.filters.sortBy.${sort}`)}
          onValueChange={(groupSort) => onChange({ groupSort })}
        />
      ) : null}
    </>
  )
}
