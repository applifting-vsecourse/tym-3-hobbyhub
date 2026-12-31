import { useNavigate } from "@tanstack/react-router"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AppForm } from "@/components/form/AppForm"
import { HeroSearch } from "@/components/hobbyhub/landing/HeroSearch"

import { EVENT_SEARCH_MAX_LENGTH, nonEmpty } from "@/features/event/lib/eventsSearch"

/**
 * The search under the title of the landing page. It finds nothing here:
 * searching opens the event list with what was typed, where the filters are.
 */
export function LandingSearch() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const form = useForm({ defaultValues: { q: "" } })
  const text = useWatch({ control: form.control, name: "q" })

  return (
    <AppForm
      form={form}
      isGuarded={false}
      role="search"
      onSubmit={({ q }) => void navigate({ to: "/events", search: { q: nonEmpty(q) } })}
    >
      <HeroSearch
        label={t("landing.search.label")}
        placeholder={t("landing.search.placeholder")}
        action={t("landing.search.submit")}
        maxLength={EVENT_SEARCH_MAX_LENGTH}
        value={text}
        onChange={(event) => form.setValue("q", event.target.value)}
      />
    </AppForm>
  )
}
