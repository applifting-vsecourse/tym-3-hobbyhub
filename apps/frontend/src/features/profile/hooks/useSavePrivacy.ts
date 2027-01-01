import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { deepEqual } from "@tanstack/react-router"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { isRefusedFor } from "@/lib/apiError"
import { TRAVEL_RADIUS_DEFAULT_KM } from "@/lib/travelRadius"

import { profileKeys } from "@/features/profile/api/profileKeys"
import type { HomeAddress } from "@/features/profile/api/profileSchemas"
import {
  useUpdateLocation,
  useUpdatePrivateDetails,
} from "@/features/profile/hooks/useProfileMutations"
import type { PrivacyValues } from "@/features/profile/lib/privacySettings"
import { privateDetailsErrorsOf } from "@/features/profile/lib/privateDetailsErrors"

/** What the server keeps of the address: not the line the picker shows. */
const homeAddressOf = (address: PrivacyValues["address"]): HomeAddress | null =>
  address && {
    street: address.street,
    city: address.city,
    postalCode: address.postalCode,
    country: address.country,
    latitude: address.latitude,
    longitude: address.longitude,
  }

/**
 * Saves the group Soukromí. The server keeps the location apart from the
 * private details and from what friends see, so only the part that differs from
 * `saved` is sent. Every answer brings the whole profile, so a part that went
 * through is not sent again when the other one fails.
 */
export function useSavePrivacy(form: UseFormReturn<PrivacyValues>, saved: PrivacyValues) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // A refused private detail has its own message: it held back the switches too.
  const [saveError, setSaveError] = useState<"failed" | "privateRefused" | null>(null)
  const updateLocation = useUpdateLocation()
  const updatePrivate = useUpdatePrivateDetails()

  const explainFailure = (error: unknown) => {
    const refused = privateDetailsErrorsOf(error)
    const isYearLocked = isRefusedFor(error, "BIRTH_YEAR_LOCKED")
    // Filled in meanwhile elsewhere. The typed year can never be saved, so it
    // goes, the right one is fetched and the next save passes.
    if (isYearLocked) {
      form.resetField("birthYear")
      void queryClient.invalidateQueries({ queryKey: profileKeys.me() })
    }
    // Which private detail the server refused, at its field.
    for (const { field, message } of refused) {
      form.setError(field, { message: t(message) })
    }
    setSaveError(refused.length > 0 && !isYearLocked ? "privateRefused" : "failed")
  }

  const save = async (values: PrivacyValues) => {
    setSaveError(null)
    try {
      const address = homeAddressOf(values.address)
      const { travelRadiusKm } = values
      const hasLocationChange =
        !deepEqual(address, homeAddressOf(saved.address)) || travelRadiusKm !== saved.travelRadiusKm
      if (address && hasLocationChange) {
        await updateLocation.mutateAsync({ ...address, travelRadiusKm })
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
  }

  /** The location was removed on its own, at once; the rest of the form stays as it is. */
  const forgetLocation = () => {
    form.resetField("address", { defaultValue: null })
    form.resetField("travelRadiusKm", { defaultValue: TRAVEL_RADIUS_DEFAULT_KM })
  }

  return { save, saveError, forgetLocation }
}
