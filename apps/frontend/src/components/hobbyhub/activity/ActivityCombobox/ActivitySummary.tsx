import { useTranslation } from "react-i18next"

import type { ActivityComboboxOption } from "@/components/hobbyhub/activity/ActivityCombobox"
import {
  ActivityIcon,
  isActivityKey,
  isCategoryKey,
} from "@/components/hobbyhub/activity/ActivityIcon"
import { CategoryIcon } from "@/components/hobbyhub/activity/CategoryIcon"
import type { CategoryGroup } from "@/lib/activityOptions"

type ActivitySummaryProps = {
  readonly selected: ActivityComboboxOption[]
  /** The category chosen as a whole, named instead of its activities. */
  readonly wholeCategory: CategoryGroup | undefined
  readonly placeholder: string
}

/** The trigger: the one activity, a whole category, or the first and how many more. */
export function ActivitySummary({ selected, wholeCategory, placeholder }: ActivitySummaryProps) {
  const { t } = useTranslation()
  const [first] = selected

  if (wholeCategory) {
    return (
      <>
        {isCategoryKey(wholeCategory.icon) ? (
          <CategoryIcon
            category={wholeCategory.icon}
            className="size-5"
          />
        ) : null}
        <span className="truncate">{wholeCategory.label}</span>
      </>
    )
  }
  if (!first) return <span className="truncate">{placeholder}</span>

  return (
    <>
      {selected.length === 1 && isActivityKey(first.icon) ? (
        <ActivityIcon
          activity={first.icon}
          className="size-5"
        />
      ) : null}
      {/* Two or more as "the first + N": a list of names would be cut off on a phone. */}
      <span className="truncate">
        {selected.length === 1
          ? first.label
          : t("hobbyhub.activityCombobox.andMore", {
              first: first.label,
              more: selected.length - 1,
            })}
      </span>
    </>
  )
}
