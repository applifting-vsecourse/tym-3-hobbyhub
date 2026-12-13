import { ChevronRightIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { isCategoryKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { CategoryIcon } from "@/components/hobbyhub/activity/CategoryIcon"
import { CommandItem } from "@/components/ui/command"
import type { CategoryGroup } from "@/lib/activityOptions"
import { CATEGORY_ROW } from "@/lib/activityOptions"
import { cn } from "@/lib/utils"

type CategoryRowProps = {
  readonly category: CategoryGroup
  /** How many of its activities are chosen; shown as a count. */
  readonly chosenCount: number
  readonly isActive: boolean
  readonly onSelect: () => void
}

/** A category that opens its activities. */
export function CategoryRow({ category, chosenCount, isActive, onSelect }: CategoryRowProps) {
  const { t } = useTranslation()

  return (
    <CommandItem
      value={CATEGORY_ROW + category.id}
      keywords={[category.label]}
      onSelect={onSelect}
      className={cn(isActive && "bg-accent text-accent-foreground")}
    >
      {isCategoryKey(category.icon) ? (
        <CategoryIcon
          category={category.icon}
          className="size-5"
        />
      ) : null}
      <span className="flex-1">{category.label}</span>
      {chosenCount > 0 ? (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 typo-caption text-primary-foreground">
          <span aria-hidden>{chosenCount}</span>
          <span className="sr-only">
            {t("hobbyhub.activityCombobox.chosenCount", { count: chosenCount })}
          </span>
        </span>
      ) : null}
      <ChevronRightIcon
        aria-hidden
        className="size-4"
      />
    </CommandItem>
  )
}
