import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { eventPhotoSrc } from "@/components/hobbyhub/cards/eventPhotoSource"
import { ProfileCoverPicker } from "@/components/hobbyhub/profile/ProfileCoverPicker"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

import { TextField } from "@/features/event/components/form/EventForm/TextField"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import type { ActivityOption } from "@/features/event/lib/eventFormValues"

export function DetailsFields({ activities }: { readonly activities: ActivityOption[] }) {
  const { t } = useTranslation()
  const form = useFormContext<EventFormValues>()
  const activityId = useWatch({ control: form.control, name: "activityId" })
  const activityIcon = activities.find((candidate) => candidate.id === activityId)?.icon

  return (
    <>
      <FormField
        control={form.control}
        name="imageUrl"
        render={({ field }) => (
          // Chosen from the app's pictures or uploaded, as the cover of a profile.
          <ProfileCoverPicker
            value={field.value}
            firstActivityIcon={activityIcon}
            onChange={(value) => form.setValue("imageUrl", value, { shouldDirty: true })}
            isNoneBlank
            resolveSrc={eventPhotoSrc}
            texts={{
              label: t("events.fields.photo"),
              change: t("events.form.photoChange"),
              sheetTitle: t("events.form.photoSheetTitle"),
              sheetDescription: t("events.form.photoSheetDescription"),
              auto: t("events.form.photoNone"),
            }}
          />
        )}
      />
      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("events.fields.description")}</FormLabel>
            <FormControl>
              <Textarea
                rows={4}
                placeholder={t("events.placeholders.description")}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <TextField
        name="equipment"
        label={t("events.fields.equipment")}
        placeholder={t("events.placeholders.equipment")}
      />
      <TextField
        name="externalChatUrl"
        type="url"
        inputMode="url"
        label={t("events.fields.externalChatUrl")}
        placeholder={t("events.placeholders.externalChatUrl")}
        description={t("events.form.contactsHint")}
      />
      <TextField
        name="contact"
        inputMode="text"
        label={t("events.fields.contact")}
        placeholder={t("events.placeholders.contact")}
      />
    </>
  )
}
