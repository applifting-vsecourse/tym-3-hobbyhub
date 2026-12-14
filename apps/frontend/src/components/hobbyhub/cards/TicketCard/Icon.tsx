import type { ReactNode } from "react"

import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"

export function Icon({
  activity,
  className,
}: {
  activity?: string
  className?: string
}): ReactNode {
  return activity && isActivityKey(activity) ? (
    <ActivityIcon
      activity={activity}
      className={className}
    />
  ) : null
}
