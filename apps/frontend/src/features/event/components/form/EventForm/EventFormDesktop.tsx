import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Separator } from "@/components/ui/separator"

import { MissingToMinimum } from "@/features/event/components/form/EventForm/MissingToMinimum"
import { PreviewFromForm } from "@/features/event/components/form/EventForm/PreviewFromForm"
import { PublishButton } from "@/features/event/components/form/EventForm/PublishButton"
import {
  StepFields,
  type StepFieldsProps,
} from "@/features/event/components/form/EventForm/StepFields"
import { STEPS } from "@/features/event/lib/eventFormSteps"

type EventFormDesktopProps = {
  readonly title: string
  readonly error: ReactNode
  readonly fieldProps: StepFieldsProps
  readonly isSubmitting: boolean
  readonly submitLabel: string
  readonly cancelAction?: ReactNode
}

/** A computer: every step as a section of one page, the preview and the button beside them. */
export function EventFormDesktop({
  title,
  error,
  fieldProps,
  isSubmitting,
  submitLabel,
  cancelAction,
}: EventFormDesktopProps) {
  const { t } = useTranslation()

  return (
    <div>
      <h1 className="typo-h1 text-foreground">{title}</h1>
      <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start">
        <div className="space-y-8">
          {STEPS.map((section, index) => (
            <section
              key={section}
              aria-labelledby={`event-section-${section}`}
            >
              {index > 0 ? <Separator className="mb-8" /> : null}
              <h2
                id={`event-section-${section}`}
                className="typo-h3 text-foreground"
              >
                {[index + 1, t(`events.form.steps.${section}`)].join(" · ")}
              </h2>
              <div className="mt-4 space-y-4">
                <StepFields
                  step={section}
                  {...fieldProps}
                />
              </div>
            </section>
          ))}
        </div>
        <aside className="space-y-4 md:sticky md:top-20">
          <PreviewFromForm activities={fieldProps.activities} />
          <MissingToMinimum />
          {/* At the button: the top of the form is far out of sight from its end. */}
          {error}
          <PublishButton
            isSubmitting={isSubmitting}
            label={submitLabel}
          />
          {cancelAction}
        </aside>
      </div>
    </div>
  )
}
