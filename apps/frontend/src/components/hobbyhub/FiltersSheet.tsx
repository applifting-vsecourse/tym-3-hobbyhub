import { useId, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react"
import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { ActivityComboboxOption } from "@/components/hobbyhub/ActivityCombobox"
import { ActivityFilter } from "@/components/hobbyhub/FiltersSheet/ActivityFilter"
import { DateFilter } from "@/components/hobbyhub/FiltersSheet/DateFilter"
import { GroupFilters } from "@/components/hobbyhub/FiltersSheet/GroupFilters"
import { PlaceRadiusFilter } from "@/components/hobbyhub/FiltersSheet/PlaceRadiusFilter"
import { RangeFilters } from "@/components/hobbyhub/FiltersSheet/RangeFilters"
import { ToggleChips } from "@/components/hobbyhub/FiltersSheet/ToggleChips"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  DEFAULT_RADIUS_KM,
  EMPTY_FILTERS,
  FILTER_TEXT_MAX_LENGTH,
  filterDraftErrors,
  RADIUS_OPTIONS_KM,
  RANGE_LIMITS,
  type EventFilters,
  type FilterActivitiesState,
  type FiltersSheetField,
} from "@/lib/eventFilters"

const DEMO_ACTIVITY_KEYS = ["florbal", "deskove-hry", "volejbal", "tenis"] as const

/** The activities offered in the combobox: the page's, or a few sample ones on the design-system page. */
export function useActivityChoices(activityOptions?: ActivityComboboxOption[]) {
  const { t } = useTranslation()
  return useMemo(
    () =>
      activityOptions ??
      DEMO_ACTIVITY_KEYS.map((key) => ({
        id: key,
        label: t(`hobbyhub.activities.${key}`),
        icon: key,
      })),
    [activityOptions, t],
  )
}

type FiltersFieldsProps = {
  draft: EventFilters
  onDraftChange: Dispatch<SetStateAction<EventFilters>>
  fields: FiltersSheetField[]
  options: ActivityComboboxOption[]
  activitiesState?: FilterActivitiesState
  sortNote?: string
}

/**
 * The fields of the filters with their messages: the same in the bottom panel
 * on a phone and in the side panel of a large screen (#224), so the two never
 * drift apart.
 */
export function FiltersFields({
  draft,
  onDraftChange: setDraft,
  fields,
  options,
  activitiesState,
  sortNote,
}: FiltersFieldsProps) {
  const { t } = useTranslation()
  const locationId = useId()
  const { isDateReversed, isNumberReversed, isNumberInvalid } = filterDraftErrors(draft)
  const update = (patch: Partial<EventFilters>) => setDraft((current) => ({ ...current, ...patch }))
  // A place picked where there was none comes with a radius; clearing it keeps the radius.
  const choosePlace = (place: EventFilters["place"]) =>
    setDraft((current) => ({
      ...current,
      place,
      radiusKm: place && !current.place ? DEFAULT_RADIUS_KM : current.radiusKm,
    }))

  return (
    <div className="flex flex-col gap-3">
      {fields.includes("activity") ? (
        <ActivityFilter
          options={options}
          activitiesState={activitiesState}
          value={draft.activities}
          onValueChange={(activities) => update({ activities })}
          onRemove={(id) =>
            setDraft((current) => ({
              ...current,
              activities: current.activities.filter((chosen) => chosen !== id),
            }))
          }
        />
      ) : null}
      {fields.includes("when") ? (
        <DateFilter
          value={draft}
          onChange={update}
          isReversed={isDateReversed}
        />
      ) : null}
      {fields.includes("place") ? (
        <PlaceRadiusFilter
          place={draft.place}
          radiusKm={draft.radiusKm}
          radiusOptions={RADIUS_OPTIONS_KM}
          onPlaceChange={choosePlace}
          onRadiusChange={(radiusKm) => update({ radiusKm })}
        />
      ) : null}
      {fields.includes("location") ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={locationId}>{t("hobbyhub.filters.location")}</Label>
          <Input
            id={locationId}
            maxLength={FILTER_TEXT_MAX_LENGTH}
            placeholder={t("hobbyhub.filters.locationPlaceholder")}
            value={draft.location}
            onChange={(event) => update({ location: event.target.value })}
          />
        </div>
      ) : null}
      {fields.includes("private") ? (
        <ToggleChips
          chips={[
            {
              key: "private",
              label: (
                <>
                  <Lock
                    aria-hidden
                    className="size-4"
                  />
                  {t("hobbyhub.filters.privateOnly")}
                </>
              ),
              isPressed: draft.onlyPrivate,
              onPressedChange: (isPressed) => update({ onlyPrivate: isPressed }),
            },
          ]}
        />
      ) : null}
      {fields.includes("freeSpots") ? (
        <ToggleChips
          chips={[
            {
              key: "freeSpots",
              label: t("hobbyhub.filters.freeSpots"),
              isPressed: draft.freeSpotsOnly,
              onPressedChange: (isPressed) => update({ freeSpotsOnly: isPressed }),
            },
            {
              key: "lastMinute",
              label: t("hobbyhub.filters.lastMinute"),
              isPressed: draft.lastMinute,
              onPressedChange: (isPressed) => update({ lastMinute: isPressed }),
            },
          ]}
        />
      ) : null}
      <RangeFilters
        draft={draft}
        fields={fields}
        limits={RANGE_LIMITS}
        onChange={update}
      />
      <GroupFilters
        draft={draft}
        fields={fields}
        onChange={update}
      />
      {isNumberReversed || isNumberInvalid ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {isNumberInvalid
            ? t("hobbyhub.filters.rangeInvalid", {
                capacity: RANGE_LIMITS.capacity.max,
                hours: RANGE_LIMITS.duration.max,
              })
            : t("hobbyhub.filters.rangeReversed")}
        </p>
      ) : null}
      {/* A page whose order is a field of its own passes "" and says nothing here. */}
      {sortNote === "" ? null : (
        <p className="typo-small text-muted-foreground">
          {sortNote ?? t("hobbyhub.filters.sortNote")}
        </p>
      )}
    </div>
  )
}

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
