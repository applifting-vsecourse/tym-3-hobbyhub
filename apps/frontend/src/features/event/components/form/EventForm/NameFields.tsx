import { useTranslation } from "react-i18next"

import {
  ActivityField,
  type ActivityFieldProps,
} from "@/features/event/components/form/EventForm/ActivityField"
import { TextField } from "@/features/event/components/form/EventForm/TextField"

/** What is played and how the event is called. */
export function NameFields(props: ActivityFieldProps) {
  const { t } = useTranslation()

  return (
    <>
      <ActivityField {...props} />
      <TextField
        name="title"
        label={t("events.fields.title")}
        placeholder={t("events.placeholders.title")}
      />
    </>
  )
}
