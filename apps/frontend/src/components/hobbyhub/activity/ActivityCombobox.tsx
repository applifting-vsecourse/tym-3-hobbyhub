import { useId, useMemo, type ComponentProps } from "react"
import { useTranslation } from "react-i18next"

import { ActivityList } from "@/components/hobbyhub/activity/ActivityCombobox/ActivityList"
import { ActivitySummary } from "@/components/hobbyhub/activity/ActivityCombobox/ActivitySummary"
import { useActivityBrowser } from "@/components/hobbyhub/activity/ActivityCombobox/useActivityBrowser"
import { isCategoryKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { ComboboxTrigger } from "@/components/hobbyhub/fields/ComboboxTrigger"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import {
  groupByCategory,
  isListedByCategory,
  sortOptions,
  toggleCategory,
  toggleChosen,
  unknownOptionsOf,
  wholeCategoryOf,
  type ActivityChoice,
} from "@/lib/activityOptions"
import { cn } from "@/lib/utils"

/** Main category of an activity (ADR-0020), as the activity lookup sends it. */
export type ActivityComboboxCategory = {
  id: string
  /** Czech name from the server; shown when the key has no translation. */
  name: string
  /** Key of the category in `CATEGORIES`: its icon and translation. */
  icon: string
  /** Position of the category in the list. */
  order: number
}

export type ActivityComboboxOption = {
  id: string
  /** Already translated; shown and searched. */
  label: string
  /** Key of the icon in `ACTIVITIES`; unknown keys get no icon. */
  icon: string
  /** Lets the list be browsed by category; searched as well. */
  category?: ActivityComboboxCategory
}

type ActivityComboboxProps = Omit<ComponentProps<"button">, "value" | "onChange"> & {
  options: ActivityComboboxOption[]
  /** Shown on the trigger while nothing is chosen. */
  placeholder: string
} & (
    | {
        isMultiple?: false
        /** Id of the chosen option, or "" for none. */
        value: string
        onValueChange: (id: string) => void
      }
    | {
        /** Several may be chosen: the list stays open, a second pick removes one, a whole category can be chosen. */
        isMultiple: true
        /** Ids of the chosen options; [] for none. */
        value: string[]
        onValueChange: (ids: string[]) => void
      }
  )

/**
 * Výběr aktivity — a combobox over the activity lookup. Filtering is
 * client-side; the whole lookup is already loaded. Forms pick one activity,
 * filters (`isMultiple`) any, and a whole category at once.
 *
 * When the options carry categories (ADR-0020) the list is browsed by them: on
 * a computer two columns in a popover (categories, then the activities of the
 * one pointed at), on a phone a bottom drawer that steps into a category and
 * back. Typing shows one list of matches from every category, each with its
 * category underneath. Without categories it is a plain alphabetical list.
 */
export function ActivityCombobox({
  options,
  isMultiple,
  value,
  onValueChange,
  placeholder,
  className,
  ...buttonProps
}: ActivityComboboxProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const listId = useId()
  const chosenIds = isMultiple ? value : value ? [value] : []

  const sortedOptions = useMemo(() => sortOptions(options, language), [options, language])
  const unknownOptions = unknownOptionsOf(
    chosenIds,
    options,
    t("hobbyhub.activityCombobox.unknown"),
  )
  const listedOptions = [...unknownOptions, ...sortedOptions]
  const selected = listedOptions.filter((option) => chosenIds.includes(option.id))
  const categoryLabel = (category: ActivityComboboxCategory) =>
    isCategoryKey(category.icon) ? t(`hobbyhub.activityCategories.${category.icon}`) : category.name
  const categories = groupByCategory(sortedOptions, categoryLabel)
  const isByCategory = isListedByCategory(categories, sortedOptions)
  const browser = useActivityBrowser({ isDesktop, isByCategory, categories, selected })

  const choice: ActivityChoice = {
    chosenIds,
    isMultiple: isMultiple === true,
    categoryLabel,
    choose: (id) => {
      if (isMultiple) {
        onValueChange(toggleChosen(value, id))
        return
      }
      onValueChange(id)
      browser.close()
    },
    chooseCategory: (category) => {
      if (isMultiple) onValueChange(toggleCategory(value, category))
    },
  }

  const trigger = (
    <ComboboxTrigger
      isOpen={browser.isOpen}
      listId={listId}
      isEmpty={selected.length === 0}
      className={className}
      {...buttonProps}
    >
      <ActivitySummary
        selected={selected}
        wholeCategory={isMultiple ? wholeCategoryOf(categories, selected) : undefined}
        placeholder={placeholder}
      />
    </ComboboxTrigger>
  )

  const list = (
    <ActivityList
      browser={browser}
      isDesktop={isDesktop}
      listId={listId}
      listedOptions={listedOptions}
      isByCategory={isByCategory}
      categories={categories}
      looseOptions={isByCategory ? unknownOptions : listedOptions}
      choice={choice}
    />
  )

  if (!isDesktop && isByCategory) {
    return (
      <Drawer
        open={browser.isOpen}
        onOpenChange={browser.open}
      >
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent className="h-[85svh]">
          <DrawerHeader>
            <DrawerTitle>{placeholder}</DrawerTitle>
            <DrawerDescription className="sr-only">
              {t("hobbyhub.activityCombobox.description")}
            </DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-3">{list}</div>
          <DrawerFooter>
            <Button
              type="button"
              onClick={browser.close}
            >
              {t("hobbyhub.activityCombobox.done")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    // Modal, so the list scrolls inside a dialog or drawer: their scroll lock
    // swallows wheel and touch events in a non-modal popover's portal.
    <Popover
      modal
      open={browser.isOpen}
      onOpenChange={browser.open}
    >
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn("w-(--radix-popover-trigger-width) p-0", isByCategory && "min-w-md")}
      >
        {list}
      </PopoverContent>
    </Popover>
  )
}
