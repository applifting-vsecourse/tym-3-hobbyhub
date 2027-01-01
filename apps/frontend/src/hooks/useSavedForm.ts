import { useEffect, useState } from "react"
import type { FieldValues, UseFormReturn } from "react-hook-form"

/**
 * For a form that stays on the page after it is saved. What was saved becomes
 * its new starting point, so the unsaved-changes guard asks about the next
 * change too, not only about the first one. `save` rejects when it fails, as
 * `AppForm` wants it.
 */
export function useSavedForm<TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>,
  save: (values: TFieldValues) => Promise<unknown>,
) {
  const [hasBeenSaved, setHasBeenSaved] = useState(false)
  const { isSubmitSuccessful, isDirty } = form.formState

  useEffect(() => {
    if (isSubmitSuccessful) form.reset(form.getValues())
  }, [form, isSubmitSuccessful])

  const onSubmit = async (values: TFieldValues) => {
    setHasBeenSaved(false)
    await save(values)
    setHasBeenSaved(true)
  }

  // The next change takes the note away.
  return { onSubmit, isSaved: hasBeenSaved && !isDirty }
}
