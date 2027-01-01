import { useEffect, useRef, useState } from "react"
import { deepEqual } from "@tanstack/react-router"
import type { FieldValues, Path, UseFormReturn } from "react-hook-form"

/**
 * For a form that stays on the page after it is saved, and whose values may
 * change on the server meanwhile (another device, a refetch of cached data).
 * What is saved becomes what the form counts its changes from, so the
 * unsaved-changes guard knows about the next change too. A change made while a
 * save is on its way, or before fresh data arrive, stays on the screen as unsaved.
 */
export function useSavedForm<TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>,
  /** What the server has, as the form holds it. */
  server: TFieldValues,
  /** Rejects when it fails, as `AppForm` wants it. */
  save: (values: TFieldValues) => Promise<unknown>,
) {
  const [hasBeenSaved, setHasBeenSaved] = useState(false)
  const baseline = useRef(server)
  const lastServer = useRef(server)
  const submitted = useRef<TFieldValues | null>(null)
  const { isSubmitSuccessful, isSubmitting, isDirty } = form.formState

  useEffect(() => {
    /** Starts from `next`, keeping the fields that differ from `reference`. */
    const startFrom = (next: TFieldValues, reference: TFieldValues) => {
      const current = form.getValues()
      baseline.current = next
      form.reset(next, { keepErrors: true })
      for (const name of Object.keys(current) as Path<TFieldValues>[]) {
        if (!deepEqual(current[name], reference[name])) {
          form.setValue(name, current[name], { shouldDirty: true })
        }
      }
    }

    if (isSubmitting) return
    // Only what was sent is saved, not what the form says by now.
    if (isSubmitSuccessful && submitted.current) {
      startFrom(submitted.current, submitted.current)
      submitted.current = null
    }
    if (!deepEqual(server, lastServer.current)) {
      lastServer.current = server
      if (!deepEqual(server, baseline.current)) startFrom(server, baseline.current)
    }
  }, [form, server, isSubmitting, isSubmitSuccessful])

  const onSubmit = async (values: TFieldValues) => {
    setHasBeenSaved(false)
    await save(values)
    submitted.current = values
    setHasBeenSaved(true)
  }

  // The next change takes the note away.
  return { onSubmit, isSaved: hasBeenSaved && !isDirty }
}
