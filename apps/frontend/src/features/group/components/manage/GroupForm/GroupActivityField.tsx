import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ActivityCombobox } from "@/components/hobbyhub/activity/ActivityCombobox"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"

import type { ActivityOption, GroupFormValues } from "@/features/group/lib/groupFormValues"

type GroupActivityFieldProps = {
  readonly activities: ActivityOption[]
  readonly isLoading: boolean
  readonly isError: boolean
  readonly onRetry: () => void
}

export function GroupActivityField({
  activities,
  isLoading,
  isError,
  onRetry,
}: GroupActivityFieldProps) {
  const { t } = useTranslation()
  const form = useFormContext<GroupFormValues>()
  const activityPlaceholder = isLoading
    ? t("groups.form.activityLoading")
    : activities.length === 0 && !isError
      ? t("groups.form.activityEmpty")
      : t("groups.form.activityPlaceholder")

  return (
    <FormField
      control={form.control}
      name="activityId"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("groups.fields.activity")}</FormLabel>
          <FormControl>
            <ActivityCombobox
              ref={field.ref}
              name={field.name}
              options={activities}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={activityPlaceholder}
              disabled={isLoading || activities.length === 0}
            />
          </FormControl>
          {isError ? (
            <div className="flex items-center justify-between gap-3">
              <p className="typo-small text-destructive-ink">{t("groups.form.activityError")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                {t("groups.form.retry")}
              </Button>
            </div>
          ) : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
