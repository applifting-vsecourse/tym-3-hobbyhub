import type {
  ActivityComboboxCategory,
  ActivityComboboxOption,
} from "@/components/hobbyhub/activity/ActivityCombobox"

/** The activities of one main category, as the list groups them. */
export type CategoryGroup = {
  id: string
  /** Translated name of the category. */
  label: string
  icon: string
  options: ActivityComboboxOption[]
}

/** What the rows of the list need to show and change the choice. */
export type ActivityChoice = {
  readonly chosenIds: string[]
  /** Several may be chosen, a whole category at once. */
  readonly isMultiple: boolean
  readonly choose: (id: string) => void
  readonly chooseCategory: (category: CategoryGroup) => void
  readonly categoryLabel: (category: ActivityComboboxCategory) => string
}

// Rows that are not activities carry a prefix, so their values never clash with an id.
export const CATEGORY_ROW = "category:"
export const ALL_ROW = "all:"
export const BACK_ROW = "back"

// "sachy" finds "Šachy": compare without accents or case. Items are keyed by id,
// so two "Neznámá aktivita" rows stay apart; the label is searched as a keyword.
const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase()
export const matchesSearch = (_id: string, search: string, keywords: string[] = []) =>
  keywords.some((keyword) => fold(keyword).includes(fold(search))) ? 1 : 0

// With dozens of activities the list is scanned by name. Sorted in the app's
// language, not the browser's: Czech puts "Ch" after "H".
export const sortOptions = (options: ActivityComboboxOption[], language: string | undefined) => {
  const collator = new Intl.Collator(language)
  return [...options].sort((a, b) => collator.compare(a.label, b.label))
}

// A chosen id the options do not know (a retired activity, an id typed into
// the address) is listed first, so whatever it filters can be seen and removed.
export const unknownOptionsOf = (
  chosenIds: string[],
  options: ActivityComboboxOption[],
  label: string,
): ActivityComboboxOption[] =>
  chosenIds
    .filter((id) => !options.some((option) => option.id === id))
    .map((id) => ({ id, label, icon: "" }))

/** The options under their categories, in the categories' order; options without one are left out. */
export const groupByCategory = (
  sortedOptions: ActivityComboboxOption[],
  categoryLabel: (category: ActivityComboboxCategory) => string,
): CategoryGroup[] => {
  const byId = new Map<string, { order: number; group: CategoryGroup }>()
  for (const option of sortedOptions) {
    const { category } = option
    if (!category) continue
    const entry = byId.get(category.id) ?? {
      order: category.order,
      group: { id: category.id, label: categoryLabel(category), icon: category.icon, options: [] },
    }
    entry.group.options.push(option)
    byId.set(category.id, entry)
  }
  return [...byId.values()].sort((a, b) => a.order - b.order).map(({ group }) => group)
}

/** Browsed by category only when every known option has one. */
export const isListedByCategory = (
  categories: CategoryGroup[],
  sortedOptions: ActivityComboboxOption[],
) => categories.length > 0 && sortedOptions.every((option) => option.category)

export const isWholeCategory = (category: CategoryGroup, chosenIds: string[]) =>
  category.options.every((option) => chosenIds.includes(option.id))

export const chosenCountIn = (category: CategoryGroup, chosenIds: string[]) =>
  category.options.filter((option) => chosenIds.includes(option.id)).length

/** A second pick of a chosen activity removes it. */
export const toggleChosen = (chosenIds: string[], id: string) =>
  chosenIds.includes(id) ? chosenIds.filter((chosen) => chosen !== id) : [...chosenIds, id]

/** Chooses every activity of the category, or none once all of them are chosen. */
export const toggleCategory = (chosenIds: string[], category: CategoryGroup) => {
  const ids = category.options.map((option) => option.id)
  return isWholeCategory(category, chosenIds)
    ? chosenIds.filter((id) => !ids.includes(id))
    : [...chosenIds, ...ids.filter((id) => !chosenIds.includes(id))]
}

/** The category that is chosen as a whole and nothing else, for the trigger to name. */
export const wholeCategoryOf = (
  categories: CategoryGroup[],
  selected: ActivityComboboxOption[],
): CategoryGroup | undefined => {
  if (selected.length < 2) return undefined
  const chosenIds = selected.map((option) => option.id)
  return categories.find(
    (category) =>
      isWholeCategory(category, chosenIds) && category.options.length === selected.length,
  )
}

/** The category of the first chosen activity that has one, else the first category. */
export const startCategoryOf = (
  categories: CategoryGroup[],
  selected: ActivityComboboxOption[],
): CategoryGroup | undefined => {
  const categoryOf = (id: string) =>
    categories.find((category) => category.options.some((option) => option.id === id))
  return selected.map((option) => categoryOf(option.id)).find(Boolean) ?? categories[0]
}
