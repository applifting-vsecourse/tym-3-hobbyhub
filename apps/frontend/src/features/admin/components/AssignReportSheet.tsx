import { useId, useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery } from "@tanstack/react-query"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { administratorsQueryOptions } from "@/features/admin/api/adminQueryOptions"
import { reportStepErrorOf, type StepSheetProps } from "@/features/admin/components/reportSteps"

const createAssignSchema = (t: TFunction) =>
  z.object({ administratorId: z.string().min(1, t("admin.reports.assign.pickRequired")) })

/**
 * #240, #73: hands the report to an active colleague. The one who has it now
 * is left out; to take it over oneself there is the button on the page.
 */
export function AssignReportSheet({
  isOpen,
  onOpenChange,
  isPending,
  error,
  onSubmit,
  excludeIds,
}: StepSheetProps<{ administratorId: string }> & { excludeIds: string[] }) {
  const { t } = useTranslation()
  const formId = useId()
  const schema = useMemo(() => createAssignSchema(t), [t])
  const form = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { administratorId: "" },
  })
  const administrators = useQuery({ ...administratorsQueryOptions(), enabled: isOpen })
  const colleagues = (administrators.data ?? []).filter(
    (administrator) => administrator.status === "ACTIVE" && !excludeIds.includes(administrator.id),
  )
  const errorMessage = reportStepErrorOf(t, error)

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={(isOpening) => {
        if (!isOpening) form.reset()
        onOpenChange(isOpening)
      }}
      title={t("admin.reports.assign.title")}
      description={t("admin.reports.assign.description")}
      hasCloseButton
      footer={
        <Button
          type="submit"
          form={formId}
          disabled={isPending}
        >
          {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("admin.reports.assign.submit")}
        </Button>
      }
    >
      <AppForm
        id={formId}
        form={form}
        onSubmit={async (values) => {
          await onSubmit(values)
          form.reset()
        }}
        // One pick in a sheet the administrator opened on purpose.
        isGuarded={false}
        className="flex flex-col gap-4 pb-1"
      >
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        {administrators.isError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center gap-3">
              {t("admin.loadFailed")}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 md:h-9"
                onClick={() => void administrators.refetch()}
              >
                {t("admin.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        <FormField
          control={form.control}
          name="administratorId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("admin.reports.assign.administrator")}</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={administrators.isPending || isPending}
              >
                <FormControl>
                  <SelectTrigger
                    ref={field.ref}
                    className="w-full"
                    onBlur={field.onBlur}
                  >
                    <SelectValue placeholder={t("admin.reports.assign.placeholder")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {colleagues.map((administrator) => (
                    <SelectItem
                      key={administrator.id}
                      value={administrator.id}
                    >
                      {`${administrator.name} (${administrator.email})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {administrators.data && colleagues.length === 0 ? (
                <p className="typo-small text-muted-foreground">
                  {t("admin.reports.assign.noColleagues")}
                </p>
              ) : null}
              <FormMessage />
            </FormItem>
          )}
        />
      </AppForm>
    </ResponsiveSheet>
  )
}
