import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"
import type { ActivityOption } from "@/components/hobbyhub/activity/activityOption"

export function ActivityName({ activity, label }: { activity: ActivityOption; label: string }) {
  return (
    <span className="flex items-center gap-2">
      {isActivityKey(activity.icon) ? (
        <ActivityIcon
          activity={activity.icon}
          className="size-5"
        />
      ) : null}
      {label}
    </span>
  )
}
