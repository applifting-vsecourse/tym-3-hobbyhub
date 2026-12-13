import { useState } from "react"

import { PopularActivities } from "@/components/hobbyhub/activity/PopularActivities"

import { ACTIVITY_OPTIONS } from "@/features/design-system/components/ControlSections/activityOptions"

const POPULAR_EXAMPLE = ACTIVITY_OPTIONS.map((option, index) => ({
  id: option.id,
  name: option.label,
  icon: option.icon,
  category: option.category,
  popularityRank: index + 1,
}))

export function PopularActivitiesExample() {
  const [chosen, setChosen] = useState<string[]>(["volejbal"])

  return (
    <PopularActivities
      activities={POPULAR_EXAMPLE}
      activityLabel={(activity) => activity.name}
      chosenIds={chosen}
      onToggle={(id) =>
        setChosen((current) =>
          current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        )
      }
    />
  )
}
