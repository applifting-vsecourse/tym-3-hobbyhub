import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { RadioChoice } from "@/components/form/RadioChoice"
import { SaveSettings } from "@/components/form/SaveSettings"
import { FormField } from "@/components/ui/form"
import { useSavedForm } from "@/hooks/useSavedForm"
import { useTheme } from "@/hooks/useTheme"

const THEMES = ["light", "dark", "system"] as const

const schema = z.object({ theme: z.enum(THEMES) })

type ThemeValues = z.infer<typeof schema>

const isTheme = (value: unknown): value is ThemeValues["theme"] =>
  THEMES.some((theme) => theme === value)

/** The appearance, kept on this device only. Nothing changes until "Uložit". */
export function ThemeForm() {
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()

  const saved: ThemeValues = { theme: isTheme(theme) ? theme : "system" }
  const form = useForm<ThemeValues>({ resolver: zodResolver(schema), defaultValues: saved })
  const { onSubmit, isSaved } = useSavedForm(form, saved, (values) => {
    setTheme(values.theme)
    return Promise.resolve()
  })

  return (
    <AppForm
      form={form}
      onSubmit={onSubmit}
      className="flex flex-col gap-6"
    >
      <FormField
        control={form.control}
        name="theme"
        render={({ field }) => (
          <RadioChoice
            label={t("settings.theme.label")}
            description={t("settings.theme.description")}
            options={THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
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
