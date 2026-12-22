import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AppForm } from "@/components/form/AppForm"
import { SearchField } from "@/components/hobbyhub/fields/SearchField"
import { FiltersSheet } from "@/components/hobbyhub/filters/FiltersSheet"
import { EMPTY_FILTERS } from "@/lib/eventFilters"

import { activityName } from "@/features/activity/activityName"
import { activitiesQueryOptions } from "@/features/activity/api/activitiesQueryOptions"
import { EVENT_SEARCH_MAX_LENGTH, nonEmpty } from "@/features/event/lib/eventsSearch"

/**
 * The search in the header of the landing page. It finds nothing here:
 * searching or filtering opens the event list already filtered.
 */
export function LandingSearch() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const form = useForm({ defaultValues: { q: "" } })
  const text = useWatch({ control: form.control, name: "q" })
  const [isFiltersOpen, setIsFiltersOpen] = useState(false)
  const activitiesQuery = useQuery(activitiesQueryOptions())
  const activityOptions = useMemo(
    () =>
      (activitiesQuery.data ?? []).map((item) => ({
        id: item.id,
        label: activityName(t, item),
        icon: item.icon,
        category: item.category,
      })),
    [activitiesQuery.data, t],
  )

  const openEvents = (filters: { activities?: string[]; location?: string } = {}) => {
    void navigate({
      to: "/events",
      search: {
        q: nonEmpty(form.getValues("q")),
        activity: filters.activities?.length ? filters.activities : undefined,
        location: nonEmpty(filters.location),
      },
    })
  }

  return (
    <>
      <AppForm
        form={form}
        isGuarded={false}
        role="search"
        className="contents"
        onSubmit={() => openEvents()}
      >
        <SearchField
          label={t("landing.search.label")}
          placeholder={t("landing.search.placeholder")}
          maxLength={EVENT_SEARCH_MAX_LENGTH}
          value={text}
          onChange={(event) => form.setValue("q", event.target.value)}
          onOpenFilters={() => setIsFiltersOpen(true)}
        />
      </AppForm>
      <FiltersSheet
        isOpen={isFiltersOpen}
        onOpenChange={setIsFiltersOpen}
        value={EMPTY_FILTERS}
        onApply={openEvents}
        fields={["activity", "location"]}
        activitiesState={{
          isLoading: activitiesQuery.isPending,
          error: activitiesQuery.error,
          onRetry: () => void activitiesQuery.refetch(),
        }}
        activityOptions={activityOptions}
      />
    </>
  )
}
