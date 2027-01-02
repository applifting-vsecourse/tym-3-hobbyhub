import type { TFunction } from "i18next"

import type { ActivityComboboxCategory } from "@/components/hobbyhub/activity/ActivityCombobox"
import { isCategoryKey } from "@/components/hobbyhub/activity/ActivityIcon"

/** The category's name in the app's language; one the app does not know keeps the server's. */
export const activityCategoryName = (
  t: TFunction,
  category: Pick<ActivityComboboxCategory, "icon" | "name">,
): string =>
  isCategoryKey(category.icon) ? t(`hobbyhub.activityCategories.${category.icon}`) : category.name
