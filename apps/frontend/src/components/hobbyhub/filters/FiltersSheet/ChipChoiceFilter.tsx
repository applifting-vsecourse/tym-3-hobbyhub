import { FilterChip } from "@/components/hobbyhub/filters/FilterChip"

type ChipChoiceFilterProps<Option extends string> = {
  readonly legend: string
  readonly options: readonly Option[]
  readonly value: Option
  readonly optionLabel: (option: Option) => string
  readonly onValueChange: (option: Option) => void
}

/** One of a few options as chips under a legend; a pressed chip stays pressed. */
export function ChipChoiceFilter<Option extends string>({
  legend,
  options,
  value,
  optionLabel,
  onValueChange,
}: ChipChoiceFilterProps<Option>) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 typo-small text-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <FilterChip
            key={option || "all"}
            pressed={value === option}
            onPressedChange={() => onValueChange(option)}
          >
            {optionLabel(option)}
          </FilterChip>
        ))}
      </div>
    </fieldset>
  )
}
