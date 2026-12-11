import type { ReactNode } from "react"
import { CheckIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  ALL_ROW,
  isWholeCategory,
  type ActivityChoice,
  type CategoryGroup,
} from "@/components/hobbyhub/ActivityCombobox/activityOptions"
import { ActivityRow } from "@/components/hobbyhub/ActivityCombobox/ActivityRow"
import { CommandGroup, CommandItem } from "@/components/ui/command"
import { cn } from "@/lib/utils"

type CategoryActivitiesProps = {
  readonly category: CategoryGroup
  readonly heading?: ReactNode
  readonly choice: ActivityChoice
}

// The activities of one category: its name as a quiet caption, "all of them"
// in a filter, then the activities.
export function CategoryActivities({ category, heading, choice }: CategoryActivitiesProps) {
  const { t } = useTranslation()
  const isWhole = isWholeCategory(category, choice.chosenIds)

  return (
    <CommandGroup heading={heading}>
      {choice.isMultiple ? (
        <CommandItem
          value={ALL_ROW + category.id}
          aria-checked={isWhole}
          onSelect={() => choice.chooseCategory(category)}
          className="text-accent-foreground"
        >
          <span
            aria-hidden
            className={cn(
              "flex size-4 items-center justify-center rounded-sm border border-input",
              isWhole && "border-primary bg-primary text-primary-foreground",
            )}
          >
            {isWhole ? <CheckIcon className="size-3.5 text-primary-foreground" /> : null}
          </span>
          <span className="typo-label">
            {t("hobbyhub.activityCombobox.selectAll", { total: category.options.length })}
          </span>
        </CommandItem>
      ) : null}
      {category.options.map((option) => (
        <ActivityRow
          key={option.id}
          option={option}
          choice={choice}
        />
      ))}
    </CommandGroup>
  )
}
