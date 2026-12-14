import type { ActivityComboboxCategory } from "@/components/hobbyhub/activity/ActivityCombobox"

export type ActivityOption = {
  id: string
  name: string
  icon: string
  /** From the activity lookup: groups the select by category. */
  category?: ActivityComboboxCategory
  /** From the activity lookup: the most popular come first as tags. */
  popularityRank?: number | null
}
