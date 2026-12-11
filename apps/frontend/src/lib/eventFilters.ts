/**
 * The model of the event (and group) filters: what can be filtered by, the
 * empty state, the limits the server keeps to and the checks of a draft. Plain
 * TypeScript, shared by the filters panels and the address of the lists.
 */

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

/** State of the request the activity options come from. */
export type FilterActivitiesState = {
  isLoading: boolean
  error: Error | null
  onRetry: () => void
}
