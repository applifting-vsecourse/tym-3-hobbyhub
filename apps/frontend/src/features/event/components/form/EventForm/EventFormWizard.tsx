import type { ReactNode } from "react"
import { ChevronLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

import { FloatingActionBar } from "@/components/form/FloatingActionBar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { MissingToMinimum } from "@/features/event/components/form/EventForm/MissingToMinimum"
import { PreviewFromForm } from "@/features/event/components/form/EventForm/PreviewFromForm"
import { PublishButton } from "@/features/event/components/form/EventForm/PublishButton"
import {
  StepFields,
  type StepFieldsProps,
} from "@/features/event/components/form/EventForm/StepFields"
import type { useEventFormSteps } from "@/features/event/components/form/EventForm/useEventFormSteps"

type EventFormWizardProps = {
  readonly steps: ReturnType<typeof useEventFormSteps>
  readonly title: string
  readonly error: ReactNode
  readonly fieldProps: StepFieldsProps
  readonly approvedCount: number
  readonly isSubmitting: boolean
  readonly submitLabel: string
  readonly backLink?: ReactNode
}

/** A phone: one step at a time, with the way on fixed to the bottom. */
export function EventFormWizard({
  steps: { allSteps, stepIndex, step, isLastStep, goBack, goNext },
  title,
  error,
  fieldProps,
  approvedCount,
  isSubmitting,
  submitLabel,
  backLink,
}: EventFormWizardProps) {
  const { t } = useTranslation()

  return (
    // Room for the action bar fixed to the bottom.
    <div className="pb-action-bar">
      {stepIndex === 0 ? (
        backLink
      ) : (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="mb-4 rounded-full"
          aria-label={t("events.form.previousStep")}
          onClick={goBack}
        >
          <ChevronLeft aria-hidden />
        </Button>
      )}
      <p className="typo-caption text-muted-foreground">
        {[
          t("events.form.stepOf", { step: stepIndex + 1, count: allSteps.length }),
          t(`events.form.steps.${step}`),
        ].join(" · ")}
      </p>
      <div
        aria-hidden
        className="mt-2 flex gap-2"
      >
        {allSteps.map((candidate, index) => (
          <span
            key={candidate}
            className={cn(
              "h-1 flex-1 rounded-full",
              index <= stepIndex ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </div>
      <h1 className="mt-4 typo-h1 text-foreground">{title}</h1>
      <div className="mt-6 space-y-4">
        {error}
        <StepFields
          step={step}
          {...fieldProps}
        />
        {step === "who" ? <MissingToMinimum approvedCount={approvedCount} /> : null}
        {step === "details" ? (
          <PreviewFromForm
            activities={fieldProps.activities}
            approvedCount={approvedCount}
          />
        ) : null}
      </div>
      {/* Under the BottomNav (z-40), so its raised "Přidat akci" stays on top. */}
      <FloatingActionBar className="fixed inset-x-0 bottom-0 z-30 bg-background px-4 pt-3 pb-above-bottom-nav">
        {/*
          Distinct keys, so the two buttons never share a DOM node. The step
          changes while the click on "Pokračovat" is still being handled;
          with one node React would flip its type to "submit" before the
          browser runs the click's default action, and the form would be
          submitted behind the organizer's back.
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
            type="button"
            size="lg"
            className="w-full"
            onClick={() => void goNext()}
          >
            {t("events.form.continue")}
          </Button>
        )}
      </FloatingActionBar>
    </div>
  )
}
