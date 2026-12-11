import type { ActivityComboboxOption } from "@/components/hobbyhub/ActivityCombobox"
import type { DateRange } from "@/components/hobbyhub/filterDateRanges"
import type {
  EventFilters,
  GroupApprovalFilter,
  GroupSortFilter,
} from "@/components/hobbyhub/FiltersSheet"

/** How a group takes people in; "" is either way. */
export const APPROVAL_CHOICES = ["", "OPEN", "APPROVAL"] as const satisfies GroupApprovalFilter[]

/** The orders of the group list. Nearest needs a place to measure from. */
export const groupSortChoices = (hasPlace: boolean): GroupSortFilter[] =>
  hasPlace ? ["newest", "members", "nearest"] : ["newest", "members"]

export type DatePreset = { key: "week" | "weekend"; range: DateRange }

/** The ready-made date ranges. On a Sunday the week is the weekend; one chip then, so only one can be pressed. */
export const datePresets = (week: DateRange, weekend: DateRange): DatePreset[] => [
  ...(week.dateFrom === weekend.dateFrom && week.dateTo === weekend.dateTo
    ? []
    : [{ key: "week" as const, range: week }]),
  { key: "weekend", range: weekend },
]

export const isSameRange = (a: DateRange, b: DateRange) =>
  a.dateFrom === b.dateFrom && a.dateTo === b.dateTo

/** The name of a chosen activity; undefined for an id the options do not know. */
export const activityLabelOf = (options: ActivityComboboxOption[], id: string) =>
  options.find((option) => option.id === id)?.label

type RangeKey = Extract<
  keyof EventFilters,
  "priceFrom" | "priceTo" | "hoursFrom" | "hoursTo" | "capacityFrom" | "capacityTo"
>

/** The ranges of the filters in their order: which ends of the filters they set, and the step typed. */
export const RANGE_FIELDS = [
  { kind: "price", from: "priceFrom", to: "priceTo", step: "1" },
  { kind: "duration", from: "hoursFrom", to: "hoursTo", step: "0.5" },
  { kind: "capacity", from: "capacityFrom", to: "capacityTo", step: "1" },
] as const satisfies {
  kind: "price" | "duration" | "capacity"
  from: RangeKey
  to: RangeKey
  step: string
}[]
