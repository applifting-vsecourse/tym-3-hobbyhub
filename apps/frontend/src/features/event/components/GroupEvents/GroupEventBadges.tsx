import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { GroupEvent } from "@/features/event/api/eventSchemas"

/** "Jen pro skupinu" and "Zrušeno": what sets a row apart from a plain public event. */
export function GroupEventBadges({ event }: { event: GroupEvent }) {
  const { t } = useTranslation()
  const isCancelled = event.status === "CANCELLED"
  const isGroupOnly = event.visibility === "GROUP_ONLY"
  return (
    <div className="flex flex-wrap gap-1.5">
      {isCancelled ? (
        <StatusBadge status="rejected">{t("groups.detail.events.cancelled")}</StatusBadge>
      ) : null}
      {isGroupOnly ? (
        <StatusBadge status="neutral">{t("groups.detail.events.groupOnly")}</StatusBadge>
      ) : null}
    </div>
  )
}
