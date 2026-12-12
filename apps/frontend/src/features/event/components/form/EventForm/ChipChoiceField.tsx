import { useId } from "react"
import { useFormContext } from "react-hook-form"

import { FormDescription, FormField, FormItem, FormMessage } from "@/components/ui/form"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

type ChipChoiceFieldProps<Option extends string> = {
  readonly name: "addressVisibility" | "approvalMode" | "durationChoice"
  readonly label: string
  readonly options: readonly Option[]
  readonly optionLabel: (option: Option) => string
  readonly description?: string
}

/** One of a few options as chips; one is always chosen. */
export function ChipChoiceField<Option extends string>({
  name,
  label,
  options,
  optionLabel,
  description,
}: ChipChoiceFieldProps<Option>) {
  const { control } = useFormContext<EventFormValues>()
  const labelId = useId()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <p
            id={labelId}
            className="typo-label-lg text-foreground"
          >
            {label}
          </p>
          <ToggleGroup
            type="single"
            variant="chip"
            spacing={2}
            aria-labelledby={labelId}
            value={field.value}
            // Radix clears the value on a second tap; one option is always chosen.
            onValueChange={(value) => {
              if (value) field.onChange(value)
            }}
            className="flex-wrap"
          >
            {options.map((option) => (
              <ToggleGroupItem
                key={option}
                value={option}
                className="h-11 px-4 md:h-9"
              >
                {optionLabel(option)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
