import { useState } from "react"
import type { FieldErrors, UseFormReturn } from "react-hook-form"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import { brokenSteps, STEP_FIELDS, stepsOf, type Step } from "@/features/event/lib/eventFormSteps"

/**
 * The step of the form shown. Kept above the layouts, so a window that changes
 * its width stays on the same one.
 */
export function useEventFormSteps({
  form,
  isDesktop,
  isOnline,
  initialStep = "name",
}: {
  readonly form: UseFormReturn<EventFormValues>
  readonly isDesktop: boolean
  readonly isOnline: boolean
  /** Where the form opens, when not at its start. */
  readonly initialStep?: Step
}) {
  const [step, setStep] = useState(initialStep)
  const allSteps = stepsOf(isOnline)
  const stepIndex = allSteps.indexOf(step)
  const isLastStep = stepIndex === allSteps.length - 1

  const goToStep = (next: Step | undefined) => {
    if (!next) return
    setStep(next)
    window.scrollTo({ top: 0 })
  }

  const goBack = () => goToStep(allSteps[stepIndex - 1])

  const goNext = async () => {
    // On a computer the button sits under a long step, its first error far above.
    if (await form.trigger(STEP_FIELDS[step], { shouldFocus: isDesktop })) {
      goToStep(allSteps[stepIndex + 1])
    }
  }

  // A rule broken on an earlier step (the start slipped into the past while
  // typing) must be shown, not hidden behind the last step.
  const showFirstBrokenStep = (errors: FieldErrors<EventFormValues>) => {
    const [broken] = brokenSteps(errors)
    if (broken !== step) goToStep(broken)
  }

  return { allSteps, stepIndex, step, isLastStep, goToStep, goBack, goNext, showFirstBrokenStep }
}
