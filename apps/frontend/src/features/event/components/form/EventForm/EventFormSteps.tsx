import { useLayoutEffect, useRef, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { MissingToMinimum } from "@/features/event/components/form/EventForm/MissingToMinimum"
import { PreviewFromForm } from "@/features/event/components/form/EventForm/PreviewFromForm"
import { PublishButton } from "@/features/event/components/form/EventForm/PublishButton"
import {
  StepFields,
  type StepFieldsProps,
} from "@/features/event/components/form/EventForm/StepFields"
import { StepProgress } from "@/features/event/components/form/EventForm/StepProgress"
import type { useEventFormSteps } from "@/features/event/components/form/EventForm/useEventFormSteps"

type EventFormStepsProps = {
  readonly steps: ReturnType<typeof useEventFormSteps>
  readonly title: string
  readonly error: ReactNode
  readonly fieldProps: StepFieldsProps
  readonly isSubmitting: boolean
  readonly submitLabel: string
  readonly cancelAction?: ReactNode
}

/** A new event on a computer: one step at a time, the preview beside it all the way. */
export function EventFormSteps({
  steps: { allSteps, stepIndex, step, isLastStep, goToStep, goBack },
  title,
  error,
  fieldProps,
  isSubmitting,
  submitLabel,
  cancelAction,
}: EventFormStepsProps) {
  const { t } = useTranslation()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const shownStep = useRef(step)

  // The button that led here may be gone with its step: the keyboard and a
  // screen reader go on from the heading. Before paint, so a field with an
  // error, which the form focuses right after, has the last word.
  useLayoutEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    headingRef.current?.focus({ preventScroll: true })
  }, [step])

  return (
    <div>
      <h1 className="typo-h1 text-foreground">{title}</h1>
      <StepProgress
        steps={allSteps}
        stepIndex={stepIndex}
        onGoToStep={goToStep}
        activities={fieldProps.activities}
      />
      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start">
        {/* A focused field stops below the header and the progress, both sticky. */}
        <div
          key={step}
          className="enter space-y-4 **:scroll-mt-48"
        >
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="typo-h3 text-foreground outline-none"
          >
            {[
              t("events.form.stepOf", { step: stepIndex + 1, count: allSteps.length }),
              t(`events.form.steps.${step}`),
            ].join(" · ")}
          </h2>
          <StepFields
            step={step}
            {...fieldProps}
          />
          {error}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              {stepIndex === 0 ? (
                cancelAction
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={goBack}
                >
                  {t("events.form.previousStep")}
                </Button>
              )}
            </div>
            <div>
              {/*
                Both submit, so Enter in a field does what the button does; the
                form moves on until the last step. Distinct keys keep a click
                on "Pokračovat" from ending on the button that publishes.
              */}
              {isLastStep ? (
                <PublishButton
                  key="publish"
                  isSubmitting={isSubmitting}
                  label={submitLabel}
                />
              ) : (
                <Button
                  key="continue"
                  type="submit"
                  size="lg"
                  className="w-full"
                >
                  {t("events.form.continue")}
                </Button>
              )}
            </div>
          </div>
        </div>
        <aside className="space-y-4 md:sticky md:top-48">
          <PreviewFromForm activities={fieldProps.activities} />
          {step === "who" ? <MissingToMinimum /> : null}
        </aside>
      </div>
    </div>
  )
}
