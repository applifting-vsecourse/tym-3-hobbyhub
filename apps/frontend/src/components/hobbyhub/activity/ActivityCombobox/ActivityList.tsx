import { useTranslation } from "react-i18next"

import type { ActivityComboboxOption } from "@/components/hobbyhub/activity/ActivityCombobox"
import { ActivityRow } from "@/components/hobbyhub/activity/ActivityCombobox/ActivityRow"
import { CategoryColumns } from "@/components/hobbyhub/activity/ActivityCombobox/CategoryColumns"
import { CategorySteps } from "@/components/hobbyhub/activity/ActivityCombobox/CategorySteps"
import type { useActivityBrowser } from "@/components/hobbyhub/activity/ActivityCombobox/useActivityBrowser"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from "@/components/ui/command"
import { matchesSearch, type ActivityChoice, type CategoryGroup } from "@/lib/activityOptions"
import { cn } from "@/lib/utils"

type ActivityListProps = {
  readonly browser: ReturnType<typeof useActivityBrowser>
  readonly isDesktop: boolean
  readonly listId: string
  /** Every option, unknown ids first, for the search. */
  readonly listedOptions: ActivityComboboxOption[]
  readonly isByCategory: boolean
  readonly categories: CategoryGroup[]
  readonly looseOptions: ActivityComboboxOption[]
  readonly choice: ActivityChoice
}

/** The search and the list: browsed by category, or the matches of what is typed. */
export function ActivityList({
  browser,
  isDesktop,
  listId,
  listedOptions,
  isByCategory,
  categories,
  looseOptions,
  choice,
}: ActivityListProps) {
  const { t } = useTranslation()
  const browsing = { categories, activeCategory: browser.activeCategory, looseOptions, choice }

  return (
    <Command
      label={t("hobbyhub.activityCombobox.search")}
      filter={matchesSearch}
      value={browser.highlighted}
      onValueChange={browser.highlight}
    >
      <CommandInput
        placeholder={t("hobbyhub.activityCombobox.search")}
        value={browser.search}
        onValueChange={browser.setSearch}
      />
      <CommandList
        id={listId}
        label={t("hobbyhub.activityCombobox.list")}
        className={cn(
          browser.isBrowsing && isDesktop && "max-h-none overflow-hidden",
          !isDesktop && "max-h-none",
        )}
      >
        {!browser.isBrowsing ? (
          <>
            <CommandEmpty>{t("hobbyhub.activityCombobox.noMatch")}</CommandEmpty>
            <CommandGroup>
              {listedOptions.map((option) => (
                <ActivityRow
                  key={option.id}
                  option={option}
                  choice={choice}
                  hasCategoryCaption={isByCategory}
                />
              ))}
            </CommandGroup>
          </>
        ) : isDesktop ? (
          <CategoryColumns
            {...browsing}
            onShowCategory={browser.showCategory}
          />
        ) : (
          <CategorySteps
            {...browsing}
            onShowCategory={browser.showCategory}
          />
        )}
      </CommandList>
    </Command>
  )
}
