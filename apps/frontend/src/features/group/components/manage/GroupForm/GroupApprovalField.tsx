import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import type { GroupFormValues } from "@/features/group/lib/groupFormValues"

/** Whether anyone joins at once, or the group decides. */
export function GroupApprovalField() {
  const { t } = useTranslation()
  const form = useFormContext<GroupFormValues>()

  return (
    <FormField
      control={form.control}
      name="approvalMode"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("groups.fields.approvalMode")}</FormLabel>
          <FormControl>
            <RadioGroup
              aria-label={t("groups.fields.approvalMode")}
              value={field.value}
              onValueChange={field.onChange}
              className="gap-3"
            >
              {(["OPEN", "APPROVAL"] as const).map((mode) => (
                <div
                  key={mode}
                  className="flex items-start gap-3"
                >
                  <RadioGroupItem
                    id={`approval-${mode}`}
                    value={mode}
                    className="mt-1"
                  />
                  <Label
                    htmlFor={`approval-${mode}`}
                    className="flex flex-col items-start gap-1"
                  >
                    {t(`groups.approval.${mode}`)}
                    <span className="typo-small font-normal text-muted-foreground">
                      {t(
                        mode === "OPEN"
                          ? "groups.form.approvalOpen"
                          : "groups.form.approvalApproval",
                      )}
                    </span>
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
