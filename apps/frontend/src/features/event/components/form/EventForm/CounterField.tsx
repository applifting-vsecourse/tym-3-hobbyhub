import { useFormContext } from "react-hook-form"

import { Counter } from "@/components/hobbyhub/fields/Counter"
import { FormDescription, FormField, FormItem, FormMessage } from "@/components/ui/form"

import { EVENT_LIMITS } from "@/features/event/api/eventSchemas"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

type CounterFieldProps = {
  readonly name: "minParticipants" | "maxParticipants" | "externalOccupiedSpots" | "maxSubstitutes"
  readonly label: string
  readonly min: number
  readonly max?: number
  readonly description?: string
}

export function CounterField({ name, label, min, max, description }: CounterFieldProps) {
  const { control } = useFormContext<EventFormValues>()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <Counter
            ref={field.ref}
            label={label}
            value={field.value}
            onValueChange={field.onChange}
            min={min}
            max={max ?? EVENT_LIMITS.participantsLimit}
            isRow
          />
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
