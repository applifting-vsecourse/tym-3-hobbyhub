import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { RadioChoice } from "@/components/form/RadioChoice"
import { SaveSettings } from "@/components/form/SaveSettings"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FormField } from "@/components/ui/form"
import { useSavedForm } from "@/hooks/useSavedForm"
import { languageOf, LANGUAGES } from "@/i18n/resources"

import { useSaveLanguage } from "@/features/auth/hooks/useSaveLanguage"
import { useSession } from "@/features/auth/hooks/useSession"

const schema = z.object({ language: z.enum(LANGUAGES.map(({ code }) => code)) })

type LanguageValues = z.infer<typeof schema>

const OPTIONS = LANGUAGES.map(({ code, label }) => ({ value: code, label, lang: code }))

/**
 * The language, kept with the account, so it follows the user to every device.
 * The app switches once it is saved.
 */
export function LanguageForm() {
  const { t, i18n } = useTranslation()
  const { user } = useSession()
  const saveLanguage = useSaveLanguage()

  const form = useForm<LanguageValues>({
    resolver: zodResolver(schema),
    defaultValues: { language: user?.language ?? languageOf(i18n.resolvedLanguage) },
  })
  const { onSubmit, isSaved } = useSavedForm(form, async ({ language }) => {
    if (language !== form.formState.defaultValues?.language) {
      await saveLanguage.mutateAsync(language)
    }
  })

  return (
    <AppForm
      form={form}
      onSubmit={onSubmit}
      className="flex flex-col gap-6"
    >
      {saveLanguage.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t("settings.saveFailed")}</AlertDescription>
        </Alert>
      ) : null}
      <FormField
        control={form.control}
        name="language"
        render={({ field }) => (
          <RadioChoice
            label={t("settings.language.label")}
            description={t("settings.language.description")}
            options={OPTIONS}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <SaveSettings
        isSaving={form.formState.isSubmitting}
        isSaved={isSaved}
      />
    </AppForm>
  )
}
