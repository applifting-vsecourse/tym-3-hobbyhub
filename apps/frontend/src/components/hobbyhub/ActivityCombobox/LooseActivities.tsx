import type { ActivityComboboxOption } from "@/components/hobbyhub/ActivityCombobox"
import type { ActivityChoice } from "@/components/hobbyhub/ActivityCombobox/activityOptions"
import { ActivityRow } from "@/components/hobbyhub/ActivityCombobox/ActivityRow"
import { CommandGroup } from "@/components/ui/command"

/** Unknown ids and options outside any category, listed above the categories. */
export function LooseActivities({
  options,
  choice,
}: {
  readonly options: ActivityComboboxOption[]
  readonly choice: ActivityChoice
}) {
  if (options.length === 0) return null

  return (
    <CommandGroup>
      {options.map((option) => (
        <ActivityRow
          key={option.id}
          option={option}
          choice={choice}
        />
      ))}
    </CommandGroup>
  )
}
