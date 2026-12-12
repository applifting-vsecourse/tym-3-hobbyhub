import type { TFunction } from "i18next"

import type { EventFilters } from "@/components/hobbyhub/FiltersSheet"

export function describeFilters(filters: EventFilters, t: TFunction) {
  const parts = [
    ...filters.activities.map((activity) => t(`hobbyhub.activities.${activity}`)),
    filters.dateFrom ? t("events.list.filters.dateFrom", { date: filters.dateFrom }) : "",
    filters.dateTo ? t("events.list.filters.dateTo", { date: filters.dateTo }) : "",
    filters.location,
  ].filter((part) => part !== "")
  return parts.length > 0 ? parts.join(", ") : "žádné"
}
