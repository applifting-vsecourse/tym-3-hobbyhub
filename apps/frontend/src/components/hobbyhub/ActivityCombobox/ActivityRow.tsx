import { CheckIcon } from "lucide-react"

import type { ActivityComboboxOption } from "@/components/hobbyhub/ActivityCombobox"
import type { ActivityChoice } from "@/components/hobbyhub/ActivityCombobox/activityOptions"
import { isActivityKey } from "@/components/hobbyhub/ActivityIcon"
import { ActivityToken } from "@/components/hobbyhub/ActivityToken"
import { CommandItem } from "@/components/ui/command"
import { cn } from "@/lib/utils"

type ActivityRowProps = {
  readonly option: ActivityComboboxOption
  readonly choice: ActivityChoice
  /** Names the category under the activity, where the list mixes categories. */
  readonly hasCategoryCaption?: boolean
}

export function ActivityRow({ option, choice, hasCategoryCaption = false }: ActivityRowProps) {
  const inCategory = option.category ? choice.categoryLabel(option.category) : ""
  const caption = hasCategoryCaption ? inCategory : ""
  const isChosen = choice.chosenIds.includes(option.id)

  return (
    <CommandItem
      value={option.id}
      // The category is searched too: "míčové" lists every ball sport.
      keywords={inCategory ? [option.label, inCategory] : [option.label]}
      // cmdk uses `aria-selected` for the highlighted row; the chosen ones carry `aria-checked`.
      aria-checked={isChosen}
      onSelect={() => choice.choose(option.id)}
    >
      {/* A chosen activity's token fills purple: easy to spot, and apart from
          the highlighted row's light tint. */}
      {isActivityKey(option.icon) ? (
        <ActivityToken
          activity={option.icon}
          isSelected={isChosen}
          className={cn("size-8", isChosen && "bg-primary text-primary-foreground")}
        />
      ) : (
        <span
          aria-hidden
          className="size-8 shrink-0 rounded-full bg-muted"
        />
      )}
      <span className="flex min-w-0 flex-col">
        <span className={cn("truncate", isChosen && "typo-label-lg")}>{option.label}</span>
        {caption ? <span className="typo-caption text-muted-foreground">{caption}</span> : null}
      </span>
      <CheckIcon
        aria-hidden
        className={cn("ml-auto size-4 text-primary", isChosen ? "opacity-100" : "opacity-0")}
      />
    </CommandItem>
  )
}
