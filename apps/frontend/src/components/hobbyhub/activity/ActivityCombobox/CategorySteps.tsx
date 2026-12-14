import { ChevronLeftIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { ActivityComboboxOption } from "@/components/hobbyhub/activity/ActivityCombobox"
import { CategoryActivities } from "@/components/hobbyhub/activity/ActivityCombobox/CategoryActivities"
import { CategoryRow } from "@/components/hobbyhub/activity/ActivityCombobox/CategoryRow"
import { LooseActivities } from "@/components/hobbyhub/activity/ActivityCombobox/LooseActivities"
import { isCategoryKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { CategoryIcon } from "@/components/hobbyhub/activity/CategoryIcon"
import { CommandGroup, CommandItem } from "@/components/ui/command"
import {
  BACK_ROW,
  chosenCountIn,
  type ActivityChoice,
  type CategoryGroup,
} from "@/lib/activityOptions"

type CategoryStepsProps = {
  readonly categories: CategoryGroup[]
  readonly activeCategory: CategoryGroup | undefined
  readonly looseOptions: ActivityComboboxOption[]
  readonly choice: ActivityChoice
  readonly onShowCategory: (id: string | null) => void
}

/** Phone: the categories, then the activities of the one tapped with a way back. */
export function CategorySteps({
  categories,
  activeCategory,
  looseOptions,
  choice,
  onShowCategory,
}: CategoryStepsProps) {
  const { t } = useTranslation()

  if (!activeCategory) {
    return (
      <>
        <LooseActivities
          options={looseOptions}
          choice={choice}
        />
        <CommandGroup>
          {categories.map((category) => (
            <CategoryRow
              key={category.id}
              category={category}
              chosenCount={chosenCountIn(category, choice.chosenIds)}
              isActive={false}
              onSelect={() => onShowCategory(category.id)}
            />
          ))}
        </CommandGroup>
      </>
    )
  }

  return (
    <>
      <CommandGroup>
        <CommandItem
          value={BACK_ROW}
          onSelect={() => onShowCategory(null)}
          className="border-b border-border typo-title"
        >
          <ChevronLeftIcon
            aria-hidden
            className="size-5 text-foreground"
          />
          <span className="sr-only">{t("hobbyhub.activityCombobox.back")}</span>
          {isCategoryKey(activeCategory.icon) ? (
            <CategoryIcon
              category={activeCategory.icon}
              className="size-5"
            />
          ) : null}
          {activeCategory.label}
        </CommandItem>
      </CommandGroup>
      <CategoryActivities
        key={activeCategory.id}
        category={activeCategory}
        choice={choice}
      />
    </>
  )
}
