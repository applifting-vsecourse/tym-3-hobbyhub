import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import {
  ActivityField,
  type ActivityFieldProps,
} from "@/features/event/components/form/EventForm/ActivityField"
import { AddressFields } from "@/features/event/components/form/EventForm/AddressFields"
import {
  RepeatDayField,
  type RepeatedEvent,
} from "@/features/event/components/form/EventForm/RepeatDayField"
import { TextField } from "@/features/event/components/form/EventForm/TextField"
import { WhenFields } from "@/features/event/components/form/EventForm/WhenFields"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

export type WhatFieldsProps = ActivityFieldProps & {
  /** The past event a new one is filled in after: then the day comes first. */
  readonly repeated?: RepeatedEvent
}

export function WhatFields({ repeated, ...activityProps }: WhatFieldsProps) {
  const { t } = useTranslation()
  const { control } = useFormContext<EventFormValues>()
  // An online event has no address to ask for.
  const venueType = useWatch({ control, name: "venueType" })

  return (
    <>
      {repeated ? <RepeatDayField event={repeated} /> : null}
      <ActivityField {...activityProps} />
      <TextField
        name="title"
        label={t("events.fields.title")}
        placeholder={t("events.placeholders.title")}
      />
      <WhenFields hasDay={!repeated} />
      {venueType === "ONLINE" ? null : <AddressFields />}
    </>
  )
}
