import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AccordionTrigger } from "@/components/ui/accordion"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import type { Step } from "@/features/event/lib/eventFormSteps"
import { stepSummary } from "@/features/event/lib/eventFormSummary"
import type { ActivityOption } from "@/features/event/lib/eventFormValues"

type SectionTriggerProps = {
  readonly section: Step
  readonly isOpen: boolean
  readonly activities: ActivityOption[]
}

/** The heading of a section with what it holds now; opens and closes its fields. */
export function SectionTrigger({ section, isOpen, activities }: SectionTriggerProps) {
  const { t, i18n } = useTranslation()
  const { control } = useFormContext<EventFormValues>()
  // Every field has a default, so none is missing from the watched values.
  const values = useWatch({ control }) as EventFormValues

  return (
    // The word on the right says what the arrow of the kit would. Without
    // `min-w-0` a long summary stretches the row past the window.
    <AccordionTrigger
      heading="h2"
      className="min-w-0 items-center hover:no-underline [&>svg]:hidden"
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-foreground">
          {/* An event being edited is out already: nothing here publishes it. */}
          {t(section === "details" ? "events.form.detailsSection" : `events.form.steps.${section}`)}
        </span>
        <span className="truncate typo-small text-muted-foreground">
          {stepSummary(section, values, { t, locale: i18n.language, activities })}
        </span>
      </span>
      <span className="shrink-0 typo-label text-primary">
        {t(isOpen ? "events.form.collapseSection" : "events.form.editSection")}
      </span>
    </AccordionTrigger>
  )
}
