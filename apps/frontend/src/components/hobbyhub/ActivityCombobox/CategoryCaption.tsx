import type { CategoryGroup } from "@/components/hobbyhub/ActivityCombobox/activityOptions"
import { CategoryIcon, isCategoryKey } from "@/components/hobbyhub/ActivityIcon"

/** The name of the category over its activities, kept quiet. */
export function CategoryCaption({ category }: { readonly category: CategoryGroup }) {
  return (
    <span className="flex items-center gap-1.5 typo-small text-muted-foreground">
      {isCategoryKey(category.icon) ? (
        <CategoryIcon
          category={category.icon}
          className="size-4"
        />
      ) : null}
      {category.label}
    </span>
  )
}
