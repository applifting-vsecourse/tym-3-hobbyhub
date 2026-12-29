import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { AppForm } from "@/components/form/AppForm"
import type { ActivityOption } from "@/components/hobbyhub/activity/activityOption"
import type { LevelOption } from "@/components/hobbyhub/activity/ActivityPicker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useNicknameAvailability } from "@/hooks/useNicknameAvailability"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"

import type { Profile } from "@/features/profile/api/profileSchemas"
import { FriendVisibilityFields } from "@/features/profile/components/EditProfileForm/FriendVisibilityFields"
import { InterestsFields } from "@/features/profile/components/EditProfileForm/InterestsFields"
import { LocationFields } from "@/features/profile/components/EditProfileForm/LocationFields"
import { PrivateFields } from "@/features/profile/components/EditProfileForm/PrivateFields"
import { PublicFields } from "@/features/profile/components/EditProfileForm/PublicFields"
import { useSaveProfile } from "@/features/profile/hooks/useSaveProfile"
import {
  createEditProfileSchema,
  editValuesOf,
  type EditProfileValues,
} from "@/features/profile/lib/editProfile"
import type { GoldCoversSlot } from "@/features/profile/lib/goldCovers"

type EditProfileFormProps = {
  profile: Profile
  activities: ActivityOption[]
  activityLabel: (activity: ActivityOption) => string
  levels: LevelOption[]
  /** The gold covers of premium and the offer of them, brought by the page. */
  goldCovers?: GoldCoversSlot
}

/**
 * Upravit profil — one form for everything, one Uložit. The server keeps the
 * public details, the activities, the address and the private details apart,
 * so only the parts that changed are sent.
 */
export function EditProfileForm({
  profile,
  activities,
  activityLabel,
  levels,
  goldCovers,
}: EditProfileFormProps) {
  const { t } = useTranslation()
  const [saved, setSaved] = useState(() => editValuesOf(profile))
  const schema = useMemo(() => createEditProfileSchema(t, saved.name), [t, saved.name])
  const form = useForm<EditProfileValues>({
    resolver: zodResolver(schema),
    defaultValues: saved,
  })

  useRevalidateOnLanguageChange(form)
  const nickname = useWatch({ control: form.control, name: "name" })
  const nicknameAvailability = useNicknameAvailability(nickname, saved.name)

  const { save, saveError, isSaving } = useSaveProfile({
    form,
    saved,
    onSaved: setSaved,
    nicknameAvailability,
  })

  return (
    <AppForm
      form={form}
      onSubmit={save}
      className="flex flex-col gap-8"
    >
      <PublicFields
        activities={activities}
        nicknameChangeableFrom={profile.nicknameChangeableFrom}
        nicknameAvailability={nicknameAvailability}
        goldCovers={goldCovers}
      />
      <InterestsFields
        activities={activities}
        activityLabel={activityLabel}
        levels={levels}
      />
      <LocationFields
        hasSavedAddress={saved.address !== null}
        onRemoved={() => {
          setSaved((current) => ({ ...current, address: null }))
          form.resetField("address", { defaultValue: null })
        }}
      />
      <PrivateFields />
      <FriendVisibilityFields />

      {saveError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {t(saveError === "privateRefused" ? "profile.privateRefused" : "profile.saveError")}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row-reverse sm:justify-start">
        <Button
          type="submit"
          className="max-md:h-11"
          disabled={isSaving}
        >
          {isSaving ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("profile.save")}
        </Button>
        <Button
          asChild
          variant="ghost"
          className="max-md:h-11"
        >
          <Link to={ROUTES.profile}>{t("profile.cancel")}</Link>
        </Button>
      </div>
    </AppForm>
  )
}
