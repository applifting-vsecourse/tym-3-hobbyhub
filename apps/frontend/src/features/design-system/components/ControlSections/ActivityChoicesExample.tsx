import { useState } from "react"

import { ActivityChoices } from "@/components/hobbyhub/activity/ActivityChoices"
import { toggleChosen } from "@/lib/activityOptions"

import { ACTIVITY_OPTIONS } from "@/features/design-system/components/ControlSections/activityOptions"

const ACTIVITIES = ACTIVITY_OPTIONS.map((option, index) => ({
  id: option.id,
  name: option.label,
  icon: option.icon,
  category: option.category,
  popularityRank: index + 1,
}))

export function ActivityChoicesExample() {
  const [chosen, setChosen] = useState<string[]>(["volejbal"])

  return (
    <ActivityChoices
      activities={ACTIVITIES}
      activityLabel={(activity) => activity.name}
      chosenIds={chosen}
      onToggle={(id) => setChosen((current) => toggleChosen(current, id))}
    />
  )
}
