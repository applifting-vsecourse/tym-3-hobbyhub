import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ActivityCombobox } from "@/components/hobbyhub/activity/ActivityCombobox"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import type { ActivityOption } from "@/features/event/lib/eventFormValues"

export type ActivityFieldProps = {
  readonly activities: ActivityOption[]
  readonly isActivitiesLoading: boolean
  readonly isActivitiesError: boolean
  readonly onRetryActivities: () => void
}

export function ActivityField({
  activities,
  isActivitiesLoading,
  isActivitiesError,
  onRetryActivities,
}: ActivityFieldProps) {
  const { t } = useTranslation()
  const form = useFormContext<EventFormValues>()

  const activityPlaceholder = isActivitiesLoading
    ? t("events.form.activityLoading")
    : activities.length === 0 && !isActivitiesError
      ? t("events.form.activityEmpty")
      : t("events.form.activityPlaceholder")

  // The usual size of a game is a starting point, overwritten on every change
  // of activity; the organizer adjusts it on the next step.
  const prefillParticipants = (activityId: string) => {
    const activity = activities.find((candidate) => candidate.id === activityId)
    if (!activity) return
    form.setValue("minParticipants", activity.defaultMinParticipants, { shouldDirty: true })
    form.setValue("maxParticipants", activity.defaultMaxParticipants, { shouldDirty: true })
  }

  return (
    <FormField
      control={form.control}
      name="activityId"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("events.fields.activity")}</FormLabel>
          <FormControl>
            <ActivityCombobox
              ref={field.ref}
              name={field.name}
              options={activities}
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value)
                prefillParticipants(value)
              }}
              onBlur={field.onBlur}
              placeholder={activityPlaceholder}
              disabled={isActivitiesLoading || activities.length === 0}
            />
          </FormControl>
          {isActivitiesError ? (
            <div className="flex items-center justify-between gap-3">
              <p className="typo-small text-destructive-ink">{t("events.form.activityError")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetryActivities}
              >
                {t("events.form.retry")}
              </Button>
            </div>
          ) : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
