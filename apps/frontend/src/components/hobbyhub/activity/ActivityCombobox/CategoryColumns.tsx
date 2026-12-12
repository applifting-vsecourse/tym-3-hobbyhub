import { useTranslation } from "react-i18next"

import type { ActivityComboboxOption } from "@/components/hobbyhub/activity/ActivityCombobox"
import { CategoryActivities } from "@/components/hobbyhub/activity/ActivityCombobox/CategoryActivities"
import { CategoryCaption } from "@/components/hobbyhub/activity/ActivityCombobox/CategoryCaption"
import { CategoryRow } from "@/components/hobbyhub/activity/ActivityCombobox/CategoryRow"
import { LooseActivities } from "@/components/hobbyhub/activity/ActivityCombobox/LooseActivities"
import { CommandGroup } from "@/components/ui/command"
import { chosenCountIn, type ActivityChoice, type CategoryGroup } from "@/lib/activityOptions"

type CategoryColumnsProps = {
  readonly categories: CategoryGroup[]
  readonly activeCategory: CategoryGroup | undefined
  readonly looseOptions: ActivityComboboxOption[]
  readonly choice: ActivityChoice
  readonly onShowCategory: (id: string) => void
}

/** Computer: categories on the left, the activities of the one pointed at on the right. */
export function CategoryColumns({
  categories,
  activeCategory,
  looseOptions,
  choice,
  onShowCategory,
}: CategoryColumnsProps) {
  const { t } = useTranslation()

  return (
    <div className="grid h-96 grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
      <CommandGroup
        aria-label={t("hobbyhub.activityCombobox.categories")}
        className="overflow-y-auto border-r border-border"
      >
        {categories.map((category) => (
          <CategoryRow
            key={category.id}
            category={category}
            chosenCount={chosenCountIn(category, choice.chosenIds)}
            isActive={category.id === activeCategory?.id}
            onSelect={() => onShowCategory(category.id)}
          />
        ))}
      </CommandGroup>
      <div className="overflow-y-auto">
        <LooseActivities
          options={looseOptions}
          choice={choice}
        />
        {activeCategory ? (
          <CategoryActivities
            key={activeCategory.id}
            category={activeCategory}
            heading={<CategoryCaption category={activeCategory} />}
            choice={choice}
          />
        ) : null}
      </div>
    </div>
  )
}
