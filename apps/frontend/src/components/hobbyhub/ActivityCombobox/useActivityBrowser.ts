import { useState } from "react"

import type { ActivityComboboxOption } from "@/components/hobbyhub/ActivityCombobox"
import {
  CATEGORY_ROW,
  startCategoryOf,
  type CategoryGroup,
} from "@/components/hobbyhub/ActivityCombobox/activityOptions"

/**
 * Where the open list is: the search, the category whose activities are shown
 * (the right column, or the step on a phone) and the highlighted row.
 */
export function useActivityBrowser({
  isDesktop,
  isByCategory,
  categories,
  selected,
}: {
  readonly isDesktop: boolean
  readonly isByCategory: boolean
  readonly categories: CategoryGroup[]
  readonly selected: ActivityComboboxOption[]
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  // The highlighted row, held here so the list opens on the active category's row.
  const [highlighted, setHighlighted] = useState("")
  const isBrowsing = isByCategory && search.trim() === ""
  const activeCategory = categories.find((category) => category.id === activeCategoryId)

  // Opening starts on the category of the first chosen activity, else the first
  // category: on a computer its activities are on the right, on a phone the
  // drawer starts on the list of categories.
  const open = (isOpening: boolean) => {
    setIsOpen(isOpening)
    if (!isOpening) return
    setSearch("")
    const start = isDesktop ? (startCategoryOf(categories, selected)?.id ?? null) : null
    setActiveCategoryId(start)
    setHighlighted(start ? CATEGORY_ROW + start : "")
  }

  // Pointing at a category on a computer (mouse or arrows) shows its activities.
  const highlight = (row: string) => {
    setHighlighted(row)
    if (isDesktop && isBrowsing && row.startsWith(CATEGORY_ROW)) {
      setActiveCategoryId(row.slice(CATEGORY_ROW.length))
    }
  }

  return {
    isOpen,
    open,
    close: () => setIsOpen(false),
    search,
    setSearch,
    isBrowsing,
    activeCategory,
    showCategory: setActiveCategoryId,
    highlighted,
    highlight,
  }
}
