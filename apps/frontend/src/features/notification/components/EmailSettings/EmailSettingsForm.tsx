import { useMemo } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AppForm } from "@/components/form/AppForm"
import { SaveSettings } from "@/components/form/SaveSettings"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Switch } from "@/components/ui/switch"
import { useSavedForm } from "@/hooks/useSavedForm"

import { EMAIL_TOPICS, type EmailTopic } from "@/features/notification/api/emailSettings"
import { useSaveEmailSettings } from "@/features/notification/hooks/useSaveEmailSettings"

/** Whether the e-mails of each topic come. */
type EmailSettingsValues = Record<EmailTopic, boolean>

const valuesOf = (disabledTopics: EmailTopic[]) =>
  Object.fromEntries(
    EMAIL_TOPICS.map((topic) => [topic, !disabledTopics.includes(topic)]),
  ) as EmailSettingsValues

type EmailSettingsFormProps = {
  email: string
  disabledTopics: EmailTopic[]
}

/** A switch per topic, saved together by "Uložit", and under them what no switch turns off. */
export function EmailSettingsForm({ email, disabledTopics }: EmailSettingsFormProps) {
  const { t } = useTranslation()
  const saveSettings = useSaveEmailSettings()
  const saved = useMemo(() => valuesOf(disabledTopics), [disabledTopics])
  const form = useForm<EmailSettingsValues>({ defaultValues: saved })
  const { onSubmit, isSaved } = useSavedForm(form, saved, (values) =>
    saveSettings.mutateAsync(EMAIL_TOPICS.filter((topic) => !values[topic])),
  )

  return (
    <AppForm
      form={form}
      onSubmit={onSubmit}
      className="flex flex-col gap-6"
    >
      <p className="typo-body text-muted-foreground">
        {t("notifications.emailSettings.intro", { email })}
      </p>
      {saveSettings.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t("settings.saveFailed")}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-4">
        {EMAIL_TOPICS.map((topic) => (
          <FormField
            key={topic}
            control={form.control}
            name={topic}
            render={({ field }) => (
              <FormItem className="flex flex-row items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <FormLabel>{t(`notifications.emailSettings.topics.${topic}.label`)}</FormLabel>
                  <FormDescription>
                    {t(`notifications.emailSettings.topics.${topic}.hint`)}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    ref={field.ref}
                    name={field.name}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                    className="mt-1"
                  />
                </FormControl>
              </FormItem>
            )}
          />
        ))}
      </div>
      <SaveSettings
        isSaving={form.formState.isSubmitting}
        isSaved={isSaved}
      />
      <p className="typo-small text-muted-foreground">{t("notifications.emailSettings.always")}</p>
    </AppForm>
  )
}
