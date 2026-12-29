import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"

import type { GroupFormValues } from "@/features/group/lib/groupFormValues"

export function GroupPlaceField() {
  const { t } = useTranslation()
  const form = useFormContext<GroupFormValues>()

  return (
    <FormField
      control={form.control}
      name="locationName"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("groups.fields.location")}</FormLabel>
          <FormControl>
            <AddressSearch
              value={field.value}
              placeholder={t("groups.form.place")}
              onSelect={(address) => {
                // The group shows the city, not the street: where it meets, not an address.
                field.onChange(address.city || address.label)
                form.setValue("latitude", address.latitude, { shouldValidate: true })
                form.setValue("longitude", address.longitude, { shouldValidate: true })
              }}
            />
          </FormControl>
          <p className="typo-small text-muted-foreground">{t("groups.form.placeHint")}</p>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
