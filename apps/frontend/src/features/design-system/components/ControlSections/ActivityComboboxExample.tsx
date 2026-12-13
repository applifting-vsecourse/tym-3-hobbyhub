import { useState } from "react"

import { ActivityCombobox } from "@/components/hobbyhub/activity/ActivityCombobox"
import { Label } from "@/components/ui/label"

import { ACTIVITY_OPTIONS } from "@/features/design-system/components/ControlSections/activityOptions"

export function ActivityComboboxExample() {
  const [activity, setActivity] = useState("")

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="ds-activity">Aktivita</Label>
      <ActivityCombobox
        id="ds-activity"
        options={ACTIVITY_OPTIONS}
        value={activity}
        onValueChange={setActivity}
        placeholder="Vyberte aktivitu"
      />
    </div>
  )
}
