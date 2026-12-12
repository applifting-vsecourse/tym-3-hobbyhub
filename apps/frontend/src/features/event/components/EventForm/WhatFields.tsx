import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import {
  ActivityField,
  type ActivityFieldProps,
} from "@/features/event/components/EventForm/ActivityField"
import { AddressFields } from "@/features/event/components/EventForm/AddressFields"
import { TextField } from "@/features/event/components/EventForm/TextField"
import { WhenFields } from "@/features/event/components/EventForm/WhenFields"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

export function WhatFields(activityProps: ActivityFieldProps) {
  const { t } = useTranslation()
  const { control } = useFormContext<EventFormValues>()
  // An online event has no address to ask for.
  const venueType = useWatch({ control, name: "venueType" })

  return (
    <>
      <ActivityField {...activityProps} />
      <TextField
        name="title"
        label={t("events.fields.title")}
        placeholder={t("events.placeholders.title")}
      />
      <WhenFields />
      {venueType === "ONLINE" ? null : <AddressFields />}
    </>
  )
}
