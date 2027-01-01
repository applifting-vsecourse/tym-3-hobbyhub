import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { ChipChoiceField } from "@/features/event/components/form/EventForm/ChipChoiceField"
import { TextField } from "@/features/event/components/form/EventForm/TextField"
import {
  CUSTOM_DURATION,
  DURATION_PRESETS,
  type EventFormValues,
} from "@/features/event/lib/eventFormSchema"

type WhenFieldsProps = {
  /** False where the day is asked for elsewhere (a repeated event). */
  readonly hasDay?: boolean
}

/** The start and how long the event takes: a chip, or hours and minutes typed by hand. */
export function WhenFields({ hasDay = true }: WhenFieldsProps) {
  const { t } = useTranslation()
  const form = useFormContext<EventFormValues>()
  const durationChoice = useWatch({ control: form.control, name: "durationChoice" })

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:items-start">
        {hasDay ? (
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("events.fields.startDate")}</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ) : null}
        <TextField
          name="startTime"
          type="time"
          label={t("events.fields.startTime")}
        />
      </div>
      <ChipChoiceField
        name="durationChoice"
        label={t("events.fields.duration")}
        options={[...DURATION_PRESETS.map(String), CUSTOM_DURATION]}
        optionLabel={(option) =>
          option === CUSTOM_DURATION
            ? t("events.duration.custom")
            : t("events.duration.hours", { count: Number(option) / 60 })
        }
      />
      {durationChoice === CUSTOM_DURATION ? (
        <div className="grid grid-cols-2 gap-3 md:items-start">
          <TextField
            name="durationHours"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            label={t("events.fields.durationHours")}
          />
          <TextField
            name="durationMinutes"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            label={t("events.fields.durationMinutes")}
          />
        </div>
      ) : null}
    </>
  )
}
