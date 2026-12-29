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
import {
  useUpdateInterests,
  useUpdateLocation,
  useUpdatePrivateDetails,
  useUpdateProfile,
} from "@/features/profile/hooks/useProfileMutations"
import type { EditProfileValues } from "@/features/profile/lib/editProfile"
import { privateDetailsErrorsOf } from "@/features/profile/lib/privateDetailsErrors"

const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)

type SaveProfileOptions = {
  form: UseFormReturn<EditProfileValues>
  /** What the server has. */
  saved: EditProfileValues
  onSaved: (values: EditProfileValues) => void
  nicknameAvailability: NicknameAvailability
}

/**
 * Saves the edited profile: the server keeps the public details, the
 * activities, the address and the private details apart, so only the parts that
 * changed are sent, one after another. Then on to the profile.
 */
export function useSaveProfile({ form, saved, onSaved, nicknameAvailability }: SaveProfileOptions) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // A refused private detail has its own message: it held back the switches too.
  const [saveError, setSaveError] = useState<"failed" | "privateRefused" | null>(null)
  const updateProfile = useUpdateProfile()
  const updateInterests = useUpdateInterests()
  const updateLocation = useUpdateLocation()
  const updatePrivate = useUpdatePrivateDetails()

  // A refused nickname or private detail is explained at its field, anything
  // else as a failed save.
  const explainFailure = (error: unknown) => {
    const refusal = nicknameRefusalOf(error)
    if (refusal) {
      form.setError("name", { message: t(NICKNAME_REFUSAL_MESSAGES[refusal], NICKNAME_LIMITS) })
      return
    }
    // The server refused a private detail: say which, at its field.
    const refused = privateDetailsErrorsOf(error)
    for (const { field, message } of refused) {
      form.setError(field, { message: t(message) })
    }
    setSaveError(refused.length > 0 ? "privateRefused" : "failed")
  }

  const save = async (values: EditProfileValues) => {
    setSaveError(null)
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
      if (values.address && differs(values.address, done.address)) {
        const { street, city, postalCode, country, latitude, longitude } = values.address
        await updateLocation.mutateAsync({ street, city, postalCode, country, latitude, longitude })
        done = { ...done, address: values.address }
      }
      // The private details and what friends see go in one request,
      // which the server saves in one write: never one without the other.
      const hasDetailsChange = values.gender !== done.gender || values.birthYear !== done.birthYear
      const hasVisibilityChange =
        values.friendsSeeEventHistory !== done.friendsSeeEventHistory ||
        values.friendsSeeUpcomingEvents !== done.friendsSeeUpcomingEvents
      if ((hasDetailsChange && values.gender && values.birthYear) || hasVisibilityChange) {
        await updatePrivate.mutateAsync({
          ...(hasDetailsChange &&
            values.gender &&
            values.birthYear && {
              gender: values.gender,
              birthYear: Number(values.birthYear.trim()),
            }),
          ...(hasVisibilityChange && {
            friendsSeeEventHistory: values.friendsSeeEventHistory,
            friendsSeeUpcomingEvents: values.friendsSeeUpcomingEvents,
          }),
        })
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

  const isSaving =
    updateProfile.isPending ||
    updateInterests.isPending ||
    updateLocation.isPending ||
    updatePrivate.isPending

  return { save, saveError, isSaving }
}
