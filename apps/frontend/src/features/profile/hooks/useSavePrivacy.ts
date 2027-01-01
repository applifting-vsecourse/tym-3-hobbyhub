import { useState } from "react"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { TRAVEL_RADIUS_DEFAULT_KM } from "@/lib/travelRadius"

import {
  useUpdateLocation,
  useUpdatePrivateDetails,
} from "@/features/profile/hooks/useProfileMutations"
import type { PrivacyValues } from "@/features/profile/lib/privacySettings"
import { privateDetailsErrorsOf } from "@/features/profile/lib/privateDetailsErrors"

const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)

/**
 * Saves the group Soukromí. The server keeps the location apart from the
 * private details and from what friends see, so only the part that changed is
 * sent. A part that went through is not sent again when the other one fails.
 */
export function useSavePrivacy(form: UseFormReturn<PrivacyValues>, initial: PrivacyValues) {
  const { t } = useTranslation()
  // What the server has.
  const [saved, setSaved] = useState(initial)
  // A refused private detail has its own message: it held back the switches too.
  const [saveError, setSaveError] = useState<"failed" | "privateRefused" | null>(null)
  const updateLocation = useUpdateLocation()
  const updatePrivate = useUpdatePrivateDetails()

  // The server refused a private detail: say which, at its field.
  const explainFailure = (error: unknown) => {
    const refused = privateDetailsErrorsOf(error)
    for (const { field, message } of refused) {
      form.setError(field, { message: t(message) })
    }
    setSaveError(refused.length > 0 ? "privateRefused" : "failed")
  }

  const save = async (values: PrivacyValues) => {
    setSaveError(null)
    try {
      const hasLocationChange =
        differs(values.address, saved.address) || values.travelRadiusKm !== saved.travelRadiusKm
      if (values.address && hasLocationChange) {
        const { street, city, postalCode, country, latitude, longitude } = values.address
        const { travelRadiusKm } = values
        await updateLocation.mutateAsync({
          street,
          city,
          postalCode,
          country,
          latitude,
          longitude,
          travelRadiusKm,
        })
        setSaved((current) => ({ ...current, address: values.address, travelRadiusKm }))
      }
      // The private details and what friends see go in one request,
      // which the server saves in one write: never one without the other.
      const hasDetailsChange =
        values.gender !== saved.gender || values.birthYear !== saved.birthYear
      const hasVisibilityChange =
        values.friendsSeeEventHistory !== saved.friendsSeeEventHistory ||
        values.friendsSeeUpcomingEvents !== saved.friendsSeeUpcomingEvents
      const details =
        hasDetailsChange && values.gender && values.birthYear
          ? { gender: values.gender, birthYear: Number(values.birthYear.trim()) }
          : null
      if (details || hasVisibilityChange) {
        await updatePrivate.mutateAsync({
          ...details,
          ...(hasVisibilityChange && {
            friendsSeeEventHistory: values.friendsSeeEventHistory,
            friendsSeeUpcomingEvents: values.friendsSeeUpcomingEvents,
          }),
        })
      }
    } catch (error) {
      explainFailure(error)
      throw error
    }
    setSaved(values)
  }

  /** The location was removed on its own, at once; the rest of the form stays as it is. */
  const forgetLocation = () => {
    const removed = { address: null, travelRadiusKm: TRAVEL_RADIUS_DEFAULT_KM }
    setSaved((current) => ({ ...current, ...removed }))
    form.resetField("address", { defaultValue: removed.address })
    form.resetField("travelRadiusKm", { defaultValue: removed.travelRadiusKm })
  }

  return { save, saved, saveError, forgetLocation }
}
