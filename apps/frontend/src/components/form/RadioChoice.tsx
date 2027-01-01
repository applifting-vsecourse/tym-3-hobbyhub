import { FormControl, FormDescription, FormItem } from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

type RadioChoiceProps<TValue extends string> = {
  /** The name of the choice; the page's heading says it, so it is not repeated. */
  label: string
  description: string
  options: readonly { value: TValue; label: string; lang?: string }[]
  value: TValue
  onChange: (value: string) => void
}

/** One of a few, all of them in sight. Goes into a `FormField`. */
export function RadioChoice<TValue extends string>({
  label,
  description,
  options,
  value,
  onChange,
}: RadioChoiceProps<TValue>) {
  return (
    <FormItem className="gap-3">
      <FormDescription>{description}</FormDescription>
      <FormControl>
        <RadioGroup
          value={value}
          onValueChange={onChange}
          // A <label for> does not name a radiogroup, which is no form control.
          aria-label={label}
          className="gap-0"
        >
          {options.map((option) => (
            <Label
              key={option.value}
              lang={option.lang}
              className="min-h-11 gap-3"
            >
              <RadioGroupItem value={option.value} />
              {option.label}
            </Label>
          ))}
        </RadioGroup>
      </FormControl>
    </FormItem>
  )
}
