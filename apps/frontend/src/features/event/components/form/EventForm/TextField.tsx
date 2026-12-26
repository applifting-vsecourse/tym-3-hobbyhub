import type { ComponentProps } from "react"
import { useFormContext } from "react-hook-form"

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

type TextFieldProps = Omit<ComponentProps<typeof Input>, "name"> & {
  // The position is no text: it comes from the suggested address.
  // Nor is the composition outside the app, fields of its own, nor the
  // switches of the substitutes.
  readonly name: Exclude<
    keyof EventFormValues,
    | "latitude"
    | "longitude"
    | "imageUrl"
    | "pinTown"
    | "externalGroups"
    | "allowsSubstitutes"
    | "hasSubstituteLimit"
  >
  readonly label: string
  readonly description?: string
}

export function TextField({ name, label, description, ...inputProps }: TextFieldProps) {
  const { control } = useFormContext<EventFormValues>()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              {...inputProps}
              {...field}
            />
          </FormControl>
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
