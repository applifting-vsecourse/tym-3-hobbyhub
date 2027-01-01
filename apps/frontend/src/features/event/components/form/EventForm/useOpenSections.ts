import { useState } from "react"
import type { FieldErrors } from "react-hook-form"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import { brokenSteps, type Step } from "@/features/event/lib/eventFormSteps"

/** The open sections of an edited event; a refused save opens those with an error. */
export function useOpenSections() {
  const [openSections, setOpenSections] = useState<Step[]>([])

  const showBrokenSections = (errors: FieldErrors<EventFormValues>) =>
    setOpenSections((open) => [...new Set([...open, ...brokenSteps(errors)])])

  return { openSections, setOpenSections, showBrokenSections }
}
