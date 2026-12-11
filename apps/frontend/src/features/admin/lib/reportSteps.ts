import type { TFunction } from "i18next"

import { ReportRefusedError } from "@/features/admin/api/reportMutations"

/** Why a step failed, in words the administrator can act on. */
export const reportStepErrorOf = (t: TFunction, error: unknown): string | null => {
  if (!error) return null
  if (error instanceof ReportRefusedError) {
    return t(`admin.reports.refused.${error.violations[0] ?? "CHANGED"}`)
  }
  return t("admin.reports.stepFailed")
}

export type StepSheetProps<TValues> = {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  isPending: boolean
  error: unknown
  onSubmit: (values: TValues) => Promise<unknown>
}
