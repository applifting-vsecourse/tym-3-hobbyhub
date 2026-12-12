import { useState } from "react"
import type { FieldErrors, UseFormReturn } from "react-hook-form"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import { firstBrokenStep, STEP_FIELDS, STEPS } from "@/features/event/lib/eventFormSteps"

/**
 * The step of the phone wizard shown. On a computer all steps are on one page
 * and this only keeps the index at rest.
 */
export function useEventFormSteps({
  form,
  isDesktop,
  isWhoFirst,
}: {
  readonly form: UseFormReturn<EventFormValues>
  readonly isDesktop: boolean
  /** #303: back from paying, on the step where the event was made private. */
  readonly isWhoFirst: boolean
}) {
  const [stepIndex, setStepIndex] = useState(() =>
    isWhoFirst && !isDesktop ? STEPS.indexOf("who") : 0,
  )
  const step = STEPS[stepIndex] ?? "what"
  const isLastStep = stepIndex === STEPS.length - 1

  const goToStep = (index: number) => {
    setStepIndex(index)
    window.scrollTo({ top: 0 })
  }

  const goNext = async () => {
    if (await form.trigger(STEP_FIELDS[step])) goToStep(stepIndex + 1)
  }

  // A rule broken on an earlier step (the start slipped into the past while
  // typing) must be shown, not hidden behind the last step.
  const showFirstBrokenStep = (errors: FieldErrors<EventFormValues>) => {
    if (isDesktop) return
    const broken = firstBrokenStep(errors)
    if (broken >= 0 && broken !== stepIndex) goToStep(broken)
  }

  return { stepIndex, step, isLastStep, goToStep, goNext, showFirstBrokenStep }
}
