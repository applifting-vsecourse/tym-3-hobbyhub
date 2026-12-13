import { useId, useMemo, type Dispatch, type SetStateAction } from "react"
import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { ActivityComboboxOption } from "@/components/hobbyhub/activity/ActivityCombobox"
import { ActivityFilter } from "@/components/hobbyhub/filters/FiltersSheet/ActivityFilter"
import { DateFilter } from "@/components/hobbyhub/filters/FiltersSheet/DateFilter"
import { GroupFilters } from "@/components/hobbyhub/filters/FiltersSheet/GroupFilters"
import { PlaceRadiusFilter } from "@/components/hobbyhub/filters/FiltersSheet/PlaceRadiusFilter"
import { RangeFilters } from "@/components/hobbyhub/filters/FiltersSheet/RangeFilters"
import { ToggleChips } from "@/components/hobbyhub/filters/FiltersSheet/ToggleChips"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  DEFAULT_RADIUS_KM,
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
