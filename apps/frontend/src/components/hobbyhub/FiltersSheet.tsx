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

export type GroupApprovalFilter = "" | "OPEN" | "APPROVAL"
export type GroupSortFilter = "newest" | "members" | "nearest"

/** The place picked for the radius filter (#261): the line of its address and its position. */
export type PlaceFilter = { label: string; latitude: number; longitude: number }

/** The radii offered around a place, in km, and the one preselected with it. The server takes up to the last. */
export const RADIUS_OPTIONS_KM = [5, 10, 25, 50] as const
export const DEFAULT_RADIUS_KM = 10

export type EventFilters = {
  /** Activity ids (or the demo keys below) chosen in the combobox. */
  activities: string[]
  /** First day (YYYY-MM-DD) of the date range; empty means no lower bound. */
  dateFrom: string
  /** Last day (YYYY-MM-DD) of the date range; empty means no upper bound. */
  dateTo: string
  location: string
  /** The place and radius of the public list (#261); no place means no radius filter. */
  place: PlaceFilter | null
  radiusKm: number
  /** Only events with a free seat. */
  freeSpotsOnly: boolean
  /** #215: only events that start within a few hours ("Last minute"). */
  lastMinute: boolean
  /** Ranges as typed (number text); empty means no bound. Price in CZK, duration in hours. */
  priceFrom: string
  priceTo: string
  hoursFrom: string
  hoursTo: string
  capacityFrom: string
  capacityTo: string
  /** Groups (ADR-0028): how a group takes people in; empty means either way. */
  approvalMode: GroupApprovalFilter
  /** Groups: only the ones with an event ahead. */
  hasUpcomingEvent: boolean
  /** Groups: the order of the list. */
  groupSort: GroupSortFilter
  /** #301: the organizer's own events, only the private ones. */
  onlyPrivate: boolean
}

export const EMPTY_FILTERS: EventFilters = {
  activities: [],
  dateFrom: "",
  dateTo: "",
  location: "",
  place: null,
  radiusKm: DEFAULT_RADIUS_KM,
  freeSpotsOnly: false,
  lastMinute: false,
  priceFrom: "",
  priceTo: "",
  hoursFrom: "",
  hoursTo: "",
  capacityFrom: "",
  capacityTo: "",
  approvalMode: "",
  hasUpcomingEvent: false,
  groupSort: "newest",
  onlyPrivate: false,
}

/** The longest text the location field takes; the server refuses more. */
export const FILTER_TEXT_MAX_LENGTH = 100

export type FiltersSheetField =
  | "activity"
  | "when"
  | "location"
  | "place"
  | "freeSpots"
  | "price"
  | "duration"
  | "capacity"
  // Only for groups (ADR-0028).
  | "approval"
  | "upcomingEvent"
  | "groupSort"
  // Only for the organizer's own events (#301).
  | "private"

/** True when both ends are set and the start is past the end. Empty or missing means open. */
export const isNumberRangeReversed = (from: string | number = "", to: string | number = "") =>
  from !== "" && to !== "" && Number(from) > Number(to)

/**
 * What the server takes of each range (#214): it refuses more with a 400, so
 * the panel and the address keep to it. Price in CZK, duration in hours.
 */
export const RANGE_LIMITS = {
  price: { max: 99_999_999.99, isInteger: false },
  duration: { max: 744, isInteger: false },
  capacity: { max: 500, isInteger: true },
} as const

type RangeLimitKind = keyof typeof RANGE_LIMITS

/** A non-negative number within the limit of its range, with at most two decimals; empty is no bound. */
export const isRangeValueValid = (kind: RangeLimitKind, value: string | number): boolean => {
  if (value === "") return true
  const { max, isInteger } = RANGE_LIMITS[kind]
  const text = String(value)
  const pattern = isInteger ? /^\d+$/ : /^\d+(\.\d{1,2})?$/
  return pattern.test(text) && Number(text) <= max
}

const DEMO_ACTIVITY_KEYS = ["florbal", "deskove-hry", "volejbal", "tenis"] as const

/** State of the request the activity options come from. */
export type FilterActivitiesState = {
  isLoading: boolean
  error: Error | null
  onRetry: () => void
}

/** What is wrong with a draft; one that has anything wrong is not applied. */
export const filterDraftErrors = (draft: EventFilters) => {
  const isDateReversed =
    draft.dateFrom !== "" && draft.dateTo !== "" && draft.dateFrom > draft.dateTo
  const isNumberReversed =
    isNumberRangeReversed(draft.priceFrom, draft.priceTo) ||
    isNumberRangeReversed(draft.hoursFrom, draft.hoursTo) ||
    isNumberRangeReversed(draft.capacityFrom, draft.capacityTo)
  const isNumberInvalid =
    !isRangeValueValid("price", draft.priceFrom) ||
    !isRangeValueValid("price", draft.priceTo) ||
    !isRangeValueValid("duration", draft.hoursFrom) ||
    !isRangeValueValid("duration", draft.hoursTo) ||
    !isRangeValueValid("capacity", draft.capacityFrom) ||
    !isRangeValueValid("capacity", draft.capacityTo)
  return {
    isDateReversed,
    isNumberReversed,
    isNumberInvalid,
    hasErrors: isDateReversed || isNumberReversed || isNumberInvalid,
  }
}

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
