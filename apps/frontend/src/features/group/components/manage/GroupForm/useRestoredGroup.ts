import { useEffect, useRef } from "react"
import type { UseFormReturn } from "react-hook-form"

import { restoreValues, type GroupFormValues } from "@/features/group/lib/groupFormValues"

/**
 * The typed group comes back as typed, still unsaved: the defaults stay, so the
 * form knows it has changes and keeps guarding them.
 */
export function useRestoredGroup(form: UseFormReturn<GroupFormValues>, draft: unknown) {
  const restoredOnce = useRef(false)
  useEffect(() => {
    if (draft === undefined || restoredOnce.current) return
    restoredOnce.current = true
    const values = restoreValues(draft)
    if (values) form.reset(values, { keepDefaultValues: true })
  }, [form, draft])
}
