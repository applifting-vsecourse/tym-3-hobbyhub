import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

import { MEETING_DAYS } from "@/features/group/api/groupSchemas"
import type { GroupFormValues } from "@/features/group/lib/groupFormValues"

export function GroupMeetingDaysField() {
  const { t } = useTranslation()
  const form = useFormContext<GroupFormValues>()

  return (
    <FormField
      control={form.control}
      name="meetingDays"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("groups.fields.meetingDays")}</FormLabel>
          <ToggleGroup
            type="multiple"
            variant="chip"
            spacing={2}
            aria-label={t("groups.fields.meetingDays")}
            className="flex-wrap"
            value={field.value.map(String)}
            onValueChange={(days) => field.onChange(days.map(Number).sort())}
          >
            {MEETING_DAYS.map((day) => (
              <ToggleGroupItem
                key={day}
                value={String(day)}
                className="h-11 md:h-9"
              >
                {t(`groups.weekdays.${day}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
