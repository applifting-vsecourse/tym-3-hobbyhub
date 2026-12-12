import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

import { AddressPicker } from "@/features/event/components/form/EventForm/AddressPicker"
import { ChipChoiceField } from "@/features/event/components/form/EventForm/ChipChoiceField"
import { TextField } from "@/features/event/components/form/EventForm/TextField"
import { ADDRESS_VISIBILITIES, type EventFormValues } from "@/features/event/lib/eventFormSchema"

/** Where the event is, how to get in and who sees the exact address. */
export function AddressFields() {
  const { t } = useTranslation()
  const form = useFormContext<EventFormValues>()
  const addressVisibility = useWatch({ control: form.control, name: "addressVisibility" })

  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 typo-label-lg text-foreground">{t("events.form.address")}</legend>
      <AddressPicker />
      <TextField
        name="street"
        label={t("events.fields.street")}
        placeholder={t("events.placeholders.street")}
        autoComplete="street-address"
      />
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
        <TextField
          name="city"
          label={t("events.fields.city")}
          placeholder={t("events.placeholders.city")}
          autoComplete="address-level2"
        />
        <TextField
          name="postalCode"
          label={t("events.fields.postalCode")}
          placeholder={t("events.placeholders.postalCode")}
          autoComplete="postal-code"
        />
      </div>
      <TextField
        name="country"
        label={t("events.fields.country")}
        autoComplete="country-name"
      />
      <TextField
        name="placeName"
        label={t("events.fields.placeName")}
        placeholder={t("events.placeholders.placeName")}
      />
      {/* #318: how to get in, for the approved only, whatever the address visibility. */}
      <FormField
        control={form.control}
        name="accessNote"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("events.fields.accessNote")}</FormLabel>
            <FormControl>
              <Textarea
                rows={3}
                placeholder={t("events.placeholders.accessNote")}
                {...field}
              />
            </FormControl>
            <FormDescription>{t("events.form.accessNoteHint")}</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      {/* #218: instead of a type of place, who sees the exact address. */}
      <ChipChoiceField
        name="addressVisibility"
        label={t("events.fields.addressVisibility")}
        options={ADDRESS_VISIBILITIES}
        optionLabel={(option) => t(`events.addressVisibility.${option}`)}
        description={t(`events.addressVisibilityHint.${addressVisibility}`)}
      />
    </fieldset>
  )
}
