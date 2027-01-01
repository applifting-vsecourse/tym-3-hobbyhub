import { useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import type { NicknameAvailability } from "@/hooks/useNicknameAvailability"
import { NICKNAME_LIMITS } from "@/lib/nickname"

import {
  NICKNAME_REFUSAL_MESSAGES,
  nicknameRefusalOf,
} from "@/features/profile/api/nicknameRefusal"
import { useUpdateInterests, useUpdateProfile } from "@/features/profile/hooks/useProfileMutations"
import type { EditProfileValues } from "@/features/profile/lib/editProfile"

const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)

type SaveProfileOptions = {
  form: UseFormReturn<EditProfileValues>
  /** What the server has. */
  saved: EditProfileValues
  onSaved: (values: EditProfileValues) => void
  nicknameAvailability: NicknameAvailability
}

/**
 * Saves the edited profile: the server keeps the public details and
 * the activities apart, so only the parts that changed are sent, one after
 * another. Then on to the profile.
 */
export function useSaveProfile({ form, saved, onSaved, nicknameAvailability }: SaveProfileOptions) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [hasFailed, setHasFailed] = useState(false)
  const updateProfile = useUpdateProfile()
  const updateInterests = useUpdateInterests()

  // A refused nickname is explained at its field, anything else as a failed save.
  const explainFailure = (error: unknown) => {
    const refusal = nicknameRefusalOf(error)
    if (refusal) {
      form.setError("name", { message: t(NICKNAME_REFUSAL_MESSAGES[refusal], NICKNAME_LIMITS) })
      return
    }
    setHasFailed(true)
  }

  const save = async (values: EditProfileValues) => {
    setHasFailed(false)
    // The hint under the field already says so; the server would refuse it.
    if (nicknameAvailability === "taken") {
      form.setFocus("name")
      return
    }
    // The activities are the one part the server insists on: it needs one.
    if (differs(values.selection, saved.selection) && values.selection.length === 0) {
      form.setError("selection", { message: t("profile.interests.none") })
      return
    }
    // What the server has so far: a part that went through is not sent again if a
    // later one fails and the form is submitted a second time.
    let done = saved
    try {
      // Only what changed, so a new name does not carry the picture along again.
      const changes = {
        ...(values.name !== done.name && { name: values.name }),
        ...(values.bio !== done.bio && { bio: values.bio || null }),
        ...(values.image !== done.image && { image: values.image }),
        ...(values.cover !== done.cover && { cover: values.cover }),
      }
      if (Object.keys(changes).length > 0) {
        await updateProfile.mutateAsync(changes)
        done = {
          ...done,
          name: values.name,
          bio: values.bio,
          image: values.image,
          cover: values.cover,
        }
      }
      if (differs(values.selection, done.selection)) {
        await updateInterests.mutateAsync({ items: values.selection })
        done = { ...done, selection: values.selection }
      }
    } catch (error) {
      onSaved(done)
      explainFailure(error)
      throw error
    }
    onSaved(values)
    form.reset(values)
    await navigate({ to: ROUTES.profile })
  }

  const isSaving = updateProfile.isPending || updateInterests.isPending

  return { save, hasFailed, isSaving }
}
