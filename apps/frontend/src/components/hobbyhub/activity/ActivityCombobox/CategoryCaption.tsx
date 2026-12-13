import { isCategoryKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { CategoryIcon } from "@/components/hobbyhub/activity/CategoryIcon"
import type { CategoryGroup } from "@/lib/activityOptions"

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
