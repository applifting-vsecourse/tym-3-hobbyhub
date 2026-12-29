import { useFormContext } from "react-hook-form"

import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Switch } from "@/components/ui/switch"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

type SwitchName = "allowsSubstitutes" | "hasSubstituteLimit"

/** One switch of the form, with its label and hint beside it. */
export function SwitchField({
  name,
  label,
  hint,
}: {
  name: SwitchName
  label: string
  hint: string
}) {
  const { control } = useFormContext<EventFormValues>()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-row items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <FormLabel>{label}</FormLabel>
            <FormDescription>{hint}</FormDescription>
          </div>
          <FormControl>
            <Switch
              ref={field.ref}
              name={field.name}
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
              className="mt-1"
            />
          </FormControl>
        </FormItem>
      )}
    />
  )
}
