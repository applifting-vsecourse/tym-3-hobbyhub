import { useEffect, useRef } from "react"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import type { Step } from "@/features/event/lib/eventFormSteps"
import { defaultValues, restoreValues } from "@/features/event/lib/eventFormValues"

export type RestoredDraft = {
  readonly values: unknown
  readonly isPrivate: boolean
  /** The phone step the organizer left for the payment from. */
  readonly step: Step
}

/**
 * The typed event comes back as typed, still unsaved: the defaults
 * stay, so the form knows it has changes and keeps guarding them.
 */
export function useRestoredDraft(
  form: UseFormReturn<EventFormValues>,
  restoredDraft: RestoredDraft | undefined,
) {
  const { t } = useTranslation()
  const restoredOnce = useRef(false)
  useEffect(() => {
    if (!restoredDraft || restoredOnce.current) return
    restoredOnce.current = true
    const values = restoreValues(restoredDraft.values, defaultValues(t))
    if (!values) return
    form.reset(
      restoredDraft.isPrivate
        ? { ...values, visibility: "PRIVATE", approvalMode: "AUTOMATIC" }
        : values,
      { keepDefaultValues: true },
    )
  }, [form, restoredDraft, t])
}
