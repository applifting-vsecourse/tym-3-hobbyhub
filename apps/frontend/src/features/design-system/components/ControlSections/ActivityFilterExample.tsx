import { useState } from "react"

import { ActivityCombobox } from "@/components/hobbyhub/activity/ActivityCombobox"
import { Label } from "@/components/ui/label"

import { ACTIVITY_OPTIONS } from "@/features/design-system/components/ControlSections/activityOptions"

export function ActivityFilterExample() {
  const [activities, setActivities] = useState<string[]>(["florbal"])

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="ds-activities">Aktivity ve filtru (jde vybrat i celou kategorii)</Label>
      <ActivityCombobox
        id="ds-activities"
        isMultiple
        options={ACTIVITY_OPTIONS}
        value={activities}
        onValueChange={setActivities}
        placeholder="Všechny aktivity"
      />
    </div>
  )
}
