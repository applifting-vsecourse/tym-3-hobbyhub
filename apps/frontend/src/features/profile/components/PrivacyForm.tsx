import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AppForm } from "@/components/form/AppForm"
import { SaveSettings } from "@/components/form/SaveSettings"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"
import { useSavedForm } from "@/hooks/useSavedForm"

import type { Profile } from "@/features/profile/api/profileSchemas"
import { FriendVisibilityFields } from "@/features/profile/components/PrivacyForm/FriendVisibilityFields"
import { LocationFields } from "@/features/profile/components/PrivacyForm/LocationFields"
import { PrivateFields } from "@/features/profile/components/PrivacyForm/PrivateFields"
import { useSavePrivacy } from "@/features/profile/hooks/useSavePrivacy"
import {
  createPrivacySchema,
  privacyValuesOf,
  type PrivacyValues,
} from "@/features/profile/lib/privacySettings"

/** What only I see of my account and what friends see of my events, in Nastavení with one Uložit. */
export function PrivacyForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation()
  const saved = useMemo(() => privacyValuesOf(profile), [profile])
  const schema = useMemo(() => createPrivacySchema(t), [t])
  const form = useForm<PrivacyValues>({ resolver: zodResolver(schema), defaultValues: saved })
  useRevalidateOnLanguageChange(form)

  const { save, saveError, forgetLocation } = useSavePrivacy(form, saved)
  const { onSubmit, isSaved } = useSavedForm(form, saved, save)

  return (
    <AppForm
      form={form}
      onSubmit={onSubmit}
      className="flex flex-col gap-8"
    >
      <LocationFields
        hasSavedAddress={profile.address !== null}
        onRemoved={forgetLocation}
      />
      <FriendVisibilityFields />
      <PrivateFields isBirthYearLocked={profile.birthYear !== null} />
      {saveError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {t(saveError === "privateRefused" ? "profile.privateRefused" : "settings.saveFailed")}
          </AlertDescription>
        </Alert>
      ) : null}
      <SaveSettings
        isSaving={form.formState.isSubmitting}
        isSaved={isSaved}
      />
    </AppForm>
  )
}
