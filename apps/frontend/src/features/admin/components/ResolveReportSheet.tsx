import { useId, useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

import {
  REPORT_RESOLUTION_NOTE_MAX_LENGTH,
  REPORT_RESOLUTION_NOTE_MIN_LENGTH,
} from "@/features/admin/api/reportSchemas"
import { reportStepErrorOf, type StepSheetProps } from "@/features/admin/components/reportSteps"

const createResolveSchema = (t: TFunction) =>
  z.object({
    note: z
      .string()
      .trim()
      .min(REPORT_RESOLUTION_NOTE_MIN_LENGTH, t("admin.reports.resolve.noteTooShort"))
      .max(REPORT_RESOLUTION_NOTE_MAX_LENGTH, t("admin.reports.resolve.noteTooLong")),
  })

/**
 * #240, #73: resolves the report with a note only administrators read. The
 * reporter learns that it was dealt with, the first time only, never how.
 */
export function ResolveReportSheet({
  isOpen,
  onOpenChange,
  isPending,
  error,
  onSubmit,
}: StepSheetProps<{ note: string }>) {
  const { t } = useTranslation()
  const formId = useId()
  const schema = useMemo(() => createResolveSchema(t), [t])
  const form = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { note: "" },
  })
  const errorMessage = reportStepErrorOf(t, error)

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={(isOpening) => {
        if (!isOpening) form.reset()
        onOpenChange(isOpening)
      }}
      title={t("admin.reports.resolve.title")}
      description={t("admin.reports.resolve.description")}
      hasCloseButton
      footer={
        <Button
          type="submit"
          form={formId}
          disabled={isPending}
        >
          {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("admin.reports.resolve.submit")}
        </Button>
      }
    >
      <AppForm
        id={formId}
        form={form}
        onSubmit={async (values) => {
          await onSubmit({ note: values.note.trim() })
          form.reset()
        }}
        className="flex flex-col gap-4 pb-1"
      >
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("admin.reports.resolve.note")}</FormLabel>
              <FormControl>
                <Textarea
                  rows={4}
                  maxLength={REPORT_RESOLUTION_NOTE_MAX_LENGTH}
                  placeholder={t("admin.reports.resolve.notePlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </AppForm>
    </ResponsiveSheet>
  )
}
